const express = require('express');
const router = express.Router();
const { usersDB, loginLogsDB, configsDB, platformConfigsDB } = require('../config/database');
const caihongAuth = require('../utils/caihong-auth');

// 管理后台首页
router.get('/', async (req, res) => {
  // 获取统计数据
  const userCount = await usersDB.count({});
  
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayLogins = await loginLogsDB.count({ 
    login_at: { $gte: today.toISOString() } 
  });
  
  // 获取最近登录记录
  const recentLogins = await loginLogsDB.find({})
    .sort({ login_at: -1 })
    .limit(10);

  // 获取用户信息
  for (let login of recentLogins) {
    if (login.user_id) {
      const user = await usersDB.findOne({ _id: login.user_id });
      if (user) {
        login.nickname = user.nickname;
        login.avatar = user.avatar;
        login.platform = user.platform;
      }
    }
  }

  // 获取平台统计
  const users = await usersDB.find({});
  const platformMap = {};
  users.forEach(user => {
    platformMap[user.platform] = (platformMap[user.platform] || 0) + 1;
  });
  const platformStats = Object.entries(platformMap)
    .map(([platform, count]) => ({ platform, count }))
    .sort((a, b) => b.count - a.count);

  res.render('admin/dashboard', {
    title: '管理后台',
    user: req.session.user || null,
    stats: {
      userCount,
      todayLogins,
      recentLogins,
      platformStats
    }
  });
});

// 用户管理
router.get('/users', async (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = 20;
  const platform = req.query.platform || '';
  const search = req.query.search || '';

  // 构建查询条件
  let query = {};
  if (platform) {
    query.platform = platform;
  }
  if (search) {
    query.$or = [
      { nickname: { $regex: new RegExp(search, 'i') } },
      { social_uid: { $regex: new RegExp(search, 'i') } }
    ];
  }

  const total = await usersDB.count(query);
  const totalPages = Math.ceil(total / limit);
  const users = await usersDB.find(query)
    .sort({ created_at: -1 })
    .skip((page - 1) * limit)
    .limit(limit);

  // 获取所有平台
  const allUsers = await usersDB.find({});
  const platforms = [...new Set(allUsers.map(u => u.platform))];

  res.render('admin/users', {
    title: '用户管理',
    user: req.session.user || null,
    users,
    platforms,
    pagination: {
      page,
      limit,
      total,
      totalPages
    },
    filters: {
      platform,
      search
    }
  });
});

// 删除用户
router.post('/users/:id/delete', async (req, res) => {
  const { id } = req.params;

  try {
    await loginLogsDB.remove({ user_id: id }, { multi: true });
    await usersDB.remove({ _id: id });
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 登录日志
router.get('/logs', async (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = 50;
  const platform = req.query.platform || '';

  let query = {};
  if (platform) {
    query.platform = platform;
  }

  const total = await loginLogsDB.count(query);
  const totalPages = Math.ceil(total / limit);
  const logs = await loginLogsDB.find(query)
    .sort({ login_at: -1 })
    .skip((page - 1) * limit)
    .limit(limit);

  // 获取用户信息
  for (let log of logs) {
    if (log.user_id) {
      const user = await usersDB.findOne({ _id: log.user_id });
      if (user) {
        log.nickname = user.nickname;
        log.avatar = user.avatar;
        log.social_uid = user.social_uid;
      }
    }
  }

  // 获取所有平台
  const allLogs = await loginLogsDB.find({});
  const platforms = [...new Set(allLogs.map(l => l.platform))];

  res.render('admin/logs', {
    title: '登录日志',
    user: req.session.user || null,
    logs,
    platforms,
    pagination: {
      page,
      limit,
      total,
      totalPages
    },
    filters: {
      platform
    }
  });
});

// 平台配置
router.get('/platforms', async (req, res) => {
  const platforms = caihongAuth.getPlatforms();
  
  // 从数据库获取平台配置
  const configs = await platformConfigsDB.find({});
  
  // 合并配置
  const platformList = platforms.map(platform => {
    const config = configs.find(c => c.platform === platform.id);
    return {
      ...platform,
      enabled: config ? config.enabled : 1,
      appid: config ? config.appid : '',
      appkey: config ? config.appkey : ''
    };
  });

  res.render('admin/platforms', {
    title: '平台配置',
    user: req.session.user || null,
    platforms: platformList
  });
});

// 更新平台配置
router.post('/platforms/:platform', async (req, res) => {
  const { platform } = req.params;
  const { enabled, appid, appkey, callback_url } = req.body;

  try {
    const existing = await platformConfigsDB.findOne({ platform });
    if (existing) {
      await platformConfigsDB.update({ platform }, {
        $set: {
          enabled: enabled ? 1 : 0,
          appid: appid || '',
          appkey: appkey || '',
          callback_url: callback_url || '',
          updated_at: new Date()
        }
      });
    } else {
      await platformConfigsDB.insert({
        platform,
        enabled: enabled ? 1 : 0,
        appid: appid || '',
        appkey: appkey || '',
        callback_url: callback_url || '',
        updated_at: new Date()
      });
    }

    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 系统配置
router.get('/settings', async (req, res) => {
  const configs = await configsDB.find({});
  
  const settings = {};
  configs.forEach(config => {
    settings[config.key] = config.value;
  });

  res.render('admin/settings', {
    title: '系统配置',
    user: req.session.user || null,
    settings
  });
});

// 更新系统配置
router.post('/settings', async (req, res) => {
  const settings = req.body;

  try {
    for (const [key, value] of Object.entries(settings)) {
      const existing = await configsDB.findOne({ key });
      if (existing) {
        await configsDB.update({ key }, { $set: { value, updated_at: new Date() } });
      } else {
        await configsDB.insert({ key, value, updated_at: new Date() });
      }
    }

    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 保存聚合登录配置
router.post('/caihong-config', async (req, res) => {
  const { api_url, appid, appkey, callback_url } = req.body;

  try {
    const configKeys = {
      'caihong_api_url': api_url,
      'caihong_appid': appid,
      'caihong_appkey': appkey,
      'caihong_callback_url': callback_url
    };

    for (const [key, value] of Object.entries(configKeys)) {
      const existing = await configsDB.findOne({ key });
      if (existing) {
        await configsDB.update({ key }, { $set: { value, updated_at: new Date() } });
      } else {
        await configsDB.insert({ key, value, updated_at: new Date() });
      }
    }

    // 更新内存中的配置
    caihongAuth.updateConfig({
      apiUrl: api_url,
      appId: appid,
      appKey: appkey,
      callbackUrl: callback_url
    });

    res.json({ success: true, message: '配置已保存' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// API文档
router.get('/api-docs', (req, res) => {
  res.render('admin/api-docs', {
    title: 'API文档',
    user: req.session.user || null
  });
});

module.exports = router;