const axios = require('axios');

class CaihongAuth {
  constructor() {
    // 默认配置（从环境变量读取，但会被数据库配置覆盖）
    this.apiUrl = process.env.CAIHONG_API_URL || 'https://login.cxavn.cn/';
    this.appId = process.env.CAIHONG_APPID || '';
    this.appKey = process.env.CAIHONG_APPKEY || '';
    this.callbackUrl = process.env.CALLBACK_URL || 'http://localhost:3001/auth/callback';
    
    // 支持的登录平台
    this.platforms = {
      qq: { name: 'QQ', icon: 'qq' },
      wx: { name: '微信', icon: 'wechat' },
      alipay: { name: '支付宝', icon: 'alipay' },
      sina: { name: '微博', icon: 'weibo' },
      baidu: { name: '百度', icon: 'baidu' },
      douyin: { name: '抖音', icon: 'douyin' },
      huawei: { name: '华为', icon: 'huawei' },
      xiaomi: { name: '小米', icon: 'xiaomi' },
      microsoft: { name: '微软', icon: 'microsoft' },
      feishu: { name: '飞书', icon: 'feishu' },
      dingtalk: { name: '钉钉', icon: 'dingtalk' },
      gitee: { name: 'Gitee', icon: 'gitee' },
      github: { name: 'GitHub', icon: 'github' }
    };
  }

  // 更新配置（从数据库加载时调用）
  updateConfig(config) {
    if (config.apiUrl) this.apiUrl = config.apiUrl;
    if (config.appId) this.appId = config.appId;
    if (config.appKey) this.appKey = config.appKey;
    if (config.callbackUrl) this.callbackUrl = config.callbackUrl;
  }

  // 获取当前配置
  getConfig() {
    return {
      apiUrl: this.apiUrl,
      appId: this.appId,
      appKey: this.appKey,
      callbackUrl: this.callbackUrl
    };
  }

  // 获取登录跳转URL
  async getLoginUrl(platform, state = '') {
    try {
      const params = {
        act: 'login',
        appid: this.appId,
        appkey: this.appKey,
        type: platform,
        redirect_uri: encodeURIComponent(this.callbackUrl),
        state: state || this.generateState()
      };

      const queryString = Object.entries(params)
        .map(([key, value]) => `${key}=${value}`)
        .join('&');

      const response = await axios.get(`${this.apiUrl}connect.php?${queryString}`);
      
      if (response.data.code === 0) {
        return {
          success: true,
          url: response.data.url,
          qrcode: response.data.qrcode || null,
          state: params.state
        };
      } else {
        return {
          success: false,
          error: response.data.msg || '获取登录地址失败'
        };
      }
    } catch (error) {
      console.error('获取登录URL失败:', error);
      return {
        success: false,
        error: error.message || '网络请求失败'
      };
    }
  }

  // 处理登录回调
  async handleCallback(platform, code, state) {
    try {
      const params = {
        act: 'callback',
        appid: this.appId,
        appkey: this.appKey,
        type: platform,
        code: code
      };

      const queryString = Object.entries(params)
        .map(([key, value]) => `${key}=${value}`)
        .join('&');

      const response = await axios.get(`${this.apiUrl}connect.php?${queryString}`);
      
      if (response.data.code === 0) {
        return {
          success: true,
          data: {
            social_uid: response.data.social_uid,
            access_token: response.data.access_token,
            nickname: response.data.nickname,
            avatar: response.data.faceimg,
            gender: response.data.gender,
            location: response.data.location,
            ip: response.data.ip,
            platform: platform
          }
        };
      } else {
        return {
          success: false,
          error: response.data.msg || '登录失败'
        };
      }
    } catch (error) {
      console.error('处理回调失败:', error);
      return {
        success: false,
        error: error.message || '网络请求失败'
      };
    }
  }

  // 查询用户信息
  async queryUserInfo(platform, socialUid) {
    try {
      const params = {
        act: 'query',
        appid: this.appId,
        appkey: this.appKey,
        type: platform,
        social_uid: socialUid
      };

      const queryString = Object.entries(params)
        .map(([key, value]) => `${key}=${value}`)
        .join('&');

      const response = await axios.get(`${this.apiUrl}connect.php?${queryString}`);
      
      if (response.data.code === 0) {
        return {
          success: true,
          data: {
            social_uid: response.data.social_uid,
            access_token: response.data.access_token,
            nickname: response.data.nickname,
            avatar: response.data.faceimg,
            gender: response.data.gender,
            location: response.data.location,
            ip: response.data.ip,
            platform: platform
          }
        };
      } else {
        return {
          success: false,
          error: response.data.msg || '查询失败'
        };
      }
    } catch (error) {
      console.error('查询用户信息失败:', error);
      return {
        success: false,
        error: error.message || '网络请求失败'
      };
    }
  }

  // 生成随机状态码
  generateState() {
    return Math.random().toString(36).substring(2, 15) + 
           Math.random().toString(36).substring(2, 15);
  }

  // 获取所有支持的平台
  getPlatforms() {
    return Object.entries(this.platforms).map(([key, value]) => ({
      id: key,
      name: value.name,
      icon: value.icon
    }));
  }

  // 检查平台是否支持
  isPlatformSupported(platform) {
    return platform in this.platforms;
  }
}

module.exports = new CaihongAuth();