const express = require('express');
const router = express.Router();
const caihongAuth = require('../utils/caihong-auth');
const { usersDB, loginLogsDB } = require('../config/database');
const jwt = require('jsonwebtoken');

// API认证中间件
function apiAuth(req, res, next) {
  const token = req.headers.authorization?.replace('Bearer ', '') || req.query.token;
  
  if (!token) {
    return res.status(401).json({ error: '缺少认证token' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-jwt-secret');
    req.user = decoded;
    next();
  } catch (error) {
    res.status(401).json({ error: '无效的token' });
  }
}

// 管理员认证中间件
function adminAuth(req, res, next) {
  const adminToken = req.headers['x-admin-token'] || req.query.admin_token;
  
  if (!adminToken || adminToken !== process.env.SUB2API_ADMIN_TOKEN) {
    return res.status(403).json({ error: '管理员认证失败' });
  }
  
  next();
}

// 获取登录URL（供sub2api调用）
router.get('/login/:platform', async (req, res) => {
  const { platform } = req.params;
  const { redirect_uri } = req.query;
  
  if (!caihongAuth.isPlatformSupported(platform)) {
    return res.status(400).json({ error: '不支持的登录平台' });
  }

  const result = await caihongAuth.getLoginUrl(platform);
  
  if (result.success) {
    res.json({
      success: true,
      url: result.url,
      qrcode: result.qrcode,
      state: result.state
    });
  } else {
    res.status(500).json({ error: result.error });
  }
});

// 处理回调（供sub2api调用）
router.post('/callback', async (req, res) => {
  const { platform, code, state } = req.body;
  
  if (!platform || !code) {
    return res.status(400).json({ error: '缺少必要参数' });
  }

  const result = await caihongAuth.handleCallback(platform, code, state);
  
  if (result.success) {
    const userData = result.data;
    
    // 查找用户
    let user = await usersDB.findOne({ 
      social_uid: userData.social_uid, 
      platform: platform 
    });
    
    if (!user) {
      // 创建新用户
      user = await usersDB.insert({
        social_uid: userData.social_uid,
        platform: platform,
        nickname: userData.nickname,
        avatar: userData.avatar,
        gender: userData.gender,
        location: userData.location,
        access_token: userData.access_token,
        raw_data: JSON.stringify(userData),
        created_at: new Date(),
        updated_at: new Date()
      });
    } else {
      // 更新用户信息
      await usersDB.update({ _id: user._id }, {
        $set: {
          nickname: userData.nickname,
          avatar: userData.avatar,
          gender: userData.gender,
          location: userData.location,
          access_token: userData.access_token,
          updated_at: new Date()
        }
      });
      user = await usersDB.findOne({ _id: user._id });
    }

    // 记录登录日志
    await loginLogsDB.insert({
      user_id: user._id,
      platform: platform,
      ip: req.ip,
      user_agent: req.get('User-Agent'),
      login_at: new Date()
    });

    // 生成JWT token
    const token = jwt.sign(
      { 
        userId: user._id, 
        socialUid: user.social_uid,
        platform: user.platform,
        nickname: user.nickname
      },
      process.env.JWT_SECRET || 'your-jwt-secret',
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );

    res.json({
      success: true,
      token: token,
      user: {
        id: user._id,
        social_uid: user.social_uid,
        platform: user.platform,
        nickname: user.nickname,
        avatar: user.avatar,
        gender: user.gender,
        location: user.location
      }
    });
  } else {
    res.status(500).json({ error: result.error });
  }
});

// 查询用户信息（供sub2api调用）
router.get('/user/:social_uid', apiAuth, async (req, res) => {
  const { social_uid } = req.params;
  const { platform } = req.query;
  
  let query = { social_uid };
  if (platform) {
    query.platform = platform;
  }
  
  const user = await usersDB.findOne(query);
  
  if (!user) {
    return res.status(404).json({ error: '用户不存在' });
  }

  res.json({
    success: true,
    user: {
      id: user._id,
      social_uid: user.social_uid,
      platform: user.platform,
      nickname: user.nickname,
      avatar: user.avatar,
      gender: user.gender,
      location: user.location,
      email: user.email,
      phone: user.phone,
      created_at: user.created_at,
      updated_at: user.updated_at
    }
  });
});

// 验证token（供sub2api调用）
router.post('/verify', async (req, res) => {
  const { token } = req.body;
  
  if (!token) {
    return res.status(400).json({ error: '缺少token' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-jwt-secret');
    
    // 查询用户最新信息
    const user = await usersDB.findOne({ _id: decoded.userId });
    
    if (!user) {
      return res.status(404).json({ error: '用户不存在' });
    }

    res.json({
      success: true,
      user: {
        id: user._id,
        social_uid: user.social_uid,
        platform: user.platform,
        nickname: user.nickname,
        avatar: user.avatar,
        gender: user.gender,
        location: user.location
      }
    });
  } catch (error) {
    res.status(401).json({ error: '无效的token' });
  }
});

// 获取支持的平台列表
router.get('/platforms', (req, res) => {
  const platforms = caihongAuth.getPlatforms();
  res.json({
    success: true,
    platforms: platforms
  });
});

// 获取用户列表（管理员接口）
router.get('/users', adminAuth, async (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 20;
  const platform = req.query.platform || '';

  let query = {};
  if (platform) {
    query.platform = platform;
  }

  const total = await usersDB.count(query);
  const users = await usersDB.find(query)
    .sort({ created_at: -1 })
    .skip((page - 1) * limit)
    .limit(limit);

  res.json({
    success: true,
    users: users.map(u => ({
      id: u._id,
      social_uid: u.social_uid,
      platform: u.platform,
      nickname: u.nickname,
      avatar: u.avatar,
      created_at: u.created_at
    })),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit)
    }
  });
});

// 获取登录日志（管理员接口）
router.get('/logs', adminAuth, async (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 50;

  const total = await loginLogsDB.count({});
  const logs = await loginLogsDB.find({})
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
        log.platform = user.platform;
      }
    }
  }

  res.json({
    success: true,
    logs,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit)
    }
  });
});

// 统计接口（管理员接口）
router.get('/stats', adminAuth, async (req, res) => {
  const userCount = await usersDB.count({});
  
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayLogins = await loginLogsDB.count({ 
    login_at: { $gte: today.toISOString() } 
  });
  
  const users = await usersDB.find({});
  const platformMap = {};
  users.forEach(user => {
    platformMap[user.platform] = (platformMap[user.platform] || 0) + 1;
  });
  const platformStats = Object.entries(platformMap)
    .map(([platform, count]) => ({ platform, count }))
    .sort((a, b) => b.count - a.count);

  res.json({
    success: true,
    stats: {
      userCount,
      todayLogins,
      platformStats
    }
  });
});

module.exports = router;