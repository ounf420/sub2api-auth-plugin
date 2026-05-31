# Sub2API 聚合登录插件

一个独立的聚合登录服务，支持13种第三方登录平台，可无缝集成到Sub2API。

## ✨ 功能特性

- 🚀 **13种登录方式**：QQ、微信、支付宝、微博、百度、抖音、华为、小米、微软、飞书、钉钉、Gitee、GitHub
- 🔐 **JWT认证**：安全的token认证机制
- 📊 **管理后台**：用户管理、登录日志、平台配置
- 🔌 **API接口**：完整的RESTful API，方便集成
- 🖼️ **iframe嵌入**：可直接嵌入到Sub2API管理后台
- 💾 **SQLite数据库**：轻量级，无需额外数据库服务

## 📦 技术栈

- **后端**：Node.js + Express
- **前端**：EJS模板 + TailwindCSS
- **数据库**：SQLite (better-sqlite3)
- **认证**：JWT

## 🚀 快速开始

### 1. 安装依赖

```bash
npm install
```

### 2. 配置环境变量

复制 `.env.example` 为 `.env`，填写配置：

```bash
cp .env.example .env
```

主要配置项：

```env
# 服务端口
PORT=3001

# 彩虹聚合登录配置（从 https://login.cxavn.cn/ 获取）
CAIHONG_API_URL=https://login.cxavn.cn/
CAIHONG_APPID=your-appid
CAIHONG_APPKEY=your-appkey

# 回调地址
CALLBACK_URL=http://localhost:3001/auth/callback

# JWT密钥
JWT_SECRET=your-jwt-secret-here
```

### 3. 启动服务

```bash
# 开发模式
npm run dev

# 生产模式
npm start
```

### 4. 访问

- 主页：http://localhost:3001
- 管理后台：http://localhost:3001/admin
- iframe嵌入：http://localhost:3001/embed
- API文档：http://localhost:3001/admin/api-docs

## 📖 API文档

### 获取登录URL

```
GET /api/login/{platform}
```

支持的平台：`qq`, `wx`, `alipay`, `sina`, `baidu`, `douyin`, `huawei`, `xiaomi`, `microsoft`, `feishu`, `dingtalk`, `gitee`, `github`

### 处理回调

```
POST /api/callback
Content-Type: application/json

{
  "platform": "qq",
  "code": "authorization_code"
}
```

### 验证Token

```
POST /api/verify
Content-Type: application/json

{
  "token": "jwt_token"
}
```

### 获取用户信息

```
GET /api/user/{social_uid}
Authorization: Bearer <token>
```

## 🔌 Sub2API集成

### 方式一：iframe嵌入

```html
<iframe 
  src="http://localhost:3001/embed?parent_origin=https://your-sub2api-domain.com" 
  width="400" 
  height="600"
  frameborder="0"
></iframe>

<script>
window.addEventListener('message', function(event) {
  if (event.data.type === 'login_success') {
    const token = event.data.token;
    // 处理登录成功
  }
});
</script>
```

### 方式二：API调用

```javascript
// 获取登录URL
const response = await fetch('http://localhost:3001/api/login/qq');
const { url } = await response.json();

// 处理回调
const callbackResponse = await fetch('http://localhost:3001/api/callback', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ platform: 'qq', code: 'authorization_code' })
});
const { token, user } = await callbackResponse.json();
```

## 📁 项目结构

```
sub2api-auth-plugin/
├── src/
│   ├── app.js              # 主应用
│   ├── config/
│   │   └── database.js     # 数据库配置
│   ├── routes/
│   │   ├── auth.js         # 认证路由
│   │   ├── admin.js        # 管理后台路由
│   │   └── api.js          # API路由
│   └── utils/
│       └── caihong-auth.js # 彩虹聚合登录SDK
├── views/
│   ├── index.ejs           # 主页
│   ├── embed.ejs           # iframe嵌入页面
│   └── admin/
│       ├── dashboard.ejs   # 仪表盘
│       ├── users.ejs       # 用户管理
│       └── api-docs.ejs    # API文档
├── public/                 # 静态资源
├── data/                   # 数据库文件
├── .env.example            # 环境变量示例
├── package.json
└── README.md
```

## 🔧 配置说明

### 获取彩虹聚合登录凭证

1. 访问 https://login.cxavn.cn/
2. 注册账号并登录
3. 创建应用，获取 `appid` 和 `appkey`
4. 配置回调地址为 `http://your-domain:3001/auth/callback`

### Sub2API配置

在Sub2API中配置此插件：

1. 在管理后台添加外部系统链接
2. 或在前端页面嵌入iframe
3. 配置API调用地址

## 📝 许可证

MIT License

## 🤝 贡献

欢迎提交Issue和Pull Request！