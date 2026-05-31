require('dotenv').config();
const express = require('express');
const cors = require('cors');
const session = require('express-session');
const path = require('path');
const { initDatabase, configsDB } = require('./config/database');
const authRoutes = require('./routes/auth');
const adminRoutes = require('./routes/admin');
const apiRoutes = require('./routes/api');
const caihongAuth = require('./utils/caihong-auth');

const app = express();
const PORT = process.env.PORT || 3001;

// 中间件配置
app.use(cors({
  origin: process.env.SUB2API_URL || 'http://localhost:3000',
  credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 会话配置（内存存储）
app.use(session({
  secret: process.env.SESSION_SECRET || 'your-secret-key',
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,
    maxAge: 24 * 60 * 60 * 1000 // 24小时
  }
}));

// 静态文件
app.use(express.static(path.join(__dirname, '../public')));

// 模板引擎
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, '../views'));

// 路由
app.use('/auth', authRoutes);
app.use('/admin', adminRoutes);
app.use('/api', apiRoutes);

// 首页
app.get('/', (req, res) => {
  res.render('index', {
    title: 'Sub2API 聚合登录插件',
    user: req.session.user || null
  });
});

// iframe嵌入页面
app.get('/embed', (req, res) => {
  res.render('embed', {
    title: '聚合登录',
    user: req.session.user || null
  });
});

// 健康检查
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// 错误处理
app.use((err, req, res, next) => {
  console.error('服务器错误:', err);
  res.status(500).json({ error: '服务器内部错误' });
});

// 从数据库加载配置
async function loadConfigFromDB() {
  try {
    const configs = await configsDB.find({});
    const configMap = {};
    configs.forEach(c => {
      configMap[c.key] = c.value;
    });
    
    // 更新聚合登录配置
    caihongAuth.updateConfig({
      apiUrl: configMap.caihong_api_url,
      appId: configMap.caihong_appid,
      appKey: configMap.caihong_appkey,
      callbackUrl: configMap.caihong_callback_url
    });
    
    console.log('从数据库加载配置完成');
    console.log('当前API地址:', caihongAuth.getConfig().apiUrl);
  } catch (error) {
    console.error('加载配置失败:', error);
  }
}

// 启动服务
async function startServer() {
  try {
    // 初始化数据库
    await initDatabase();
    console.log('数据库初始化完成');
    
    // 从数据库加载配置
    await loadConfigFromDB();
    
    app.listen(PORT, () => {
      console.log(`聚合登录服务已启动: http://localhost:${PORT}`);
      console.log(`管理后台: http://localhost:${PORT}/admin`);
      console.log(`系统配置: http://localhost:${PORT}/admin/settings`);
      console.log(`iframe嵌入: http://localhost:${PORT}/embed`);
      console.log(`API文档: http://localhost:${PORT}/admin/api-docs`);
    });
  } catch (error) {
    console.error('服务启动失败:', error);
    process.exit(1);
  }
}

startServer();