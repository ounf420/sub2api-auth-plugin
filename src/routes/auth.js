const express = require('express');
const router = express.Router();
const caihongAuth = require('../utils/caihong-auth');
const { usersDB, loginLogsDB } = require('../config/database');
const jwt = require('jsonwebtoken');

// 获取登录URL
router.get('/login/:platform', async (req, res) => {
  const { platform } = req.params;
  const { redirect } = req.query;
  
  if (!caihongAuth.isPlatformSupported(platform)) {
    return res.status(400).json({ error: '不支持的登录平台' });
  }

  // 保存重定向地址到session
  if (redirect) {
    req.session.redirectUrl = redirect;
  }

  const result = await caihongAuth.getLoginUrl(platform);
  
  if (result.success) {
    // 保存state到session用于验证
    req.session.oauthState = result.state;
    req.session.oauthPlatform = platform;
    
    res.json({
      success: true,
      url: result.url,
      qrcode: result.qrcode
    });
  } else {
    res.status(500).json({ error: result.error });
  }
});

// 处理登录回调
router.get('/callback', async (req, res) => {
  const { code, state, type } = req.query;
  
  // 验证state
  if (state && state !== req.session.oauthState) {
    return res.status(400).json({ error: '无效的状态码' });
  }

  const platform = type || req.session.oauthPlatform;
  
  if (!platform || !caihongAuth.isPlatformSupported(platform)) {
    return res.status(400).json({ error: '无效的登录平台' });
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

    // 保存到session
    req.session.user = {
      id: user._id,
      socialUid: user.social_uid,
      platform: user.platform,
      nickname: user.nickname,
      avatar: user.avatar
    };

    // 清除oauth状态
    delete req.session.oauthState;
    delete req.session.oauthPlatform;

    // 重定向到前端或返回token
    const redirectUrl = req.session.redirectUrl || '/';
    delete req.session.redirectUrl;

    if (req.headers.accept && req.headers.accept.includes('application/json')) {
      res.json({
        success: true,
        token: token,
        user: {
          id: user._id,
          nickname: user.nickname,
          avatar: user.avatar,
          platform: user.platform
        }
      });
    } else {
      // 重定向到前端页面，携带token
      const separator = redirectUrl.includes('?') ? '&' : '?';
      res.redirect(`${redirectUrl}${separator}token=${token}`);
    }
  } else {
    res.status(500).json({ error: result.error });
  }
});

// 登出
router.post('/logout', (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      return res.status(500).json({ error: '登出失败' });
    }
    res.json({ success: true });
  });
});

// 获取当前用户信息
router.get('/me', (req, res) => {
  if (!req.session.user) {
    return res.status(401).json({ error: '未登录' });
  }
  
  res.json({
    success: true,
    user: req.session.user
  });
});

// 验证JWT token
router.post('/verify', (req, res) => {
  const { token } = req.body;
  
  if (!token) {
    return res.status(400).json({ error: '缺少token' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-jwt-secret');
    res.json({
      success: true,
      user: decoded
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

module.exports = router;