const Datastore = require('nedb-promises');
const path = require('path');
const fs = require('fs');

const dataDir = path.join(__dirname, '../../data');

// 确保数据目录存在
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

// 创建数据存储
const usersDB = Datastore.create({ filename: path.join(dataDir, 'users.db'), autoload: true });
const loginLogsDB = Datastore.create({ filename: path.join(dataDir, 'login_logs.db'), autoload: true });
const configsDB = Datastore.create({ filename: path.join(dataDir, 'configs.db'), autoload: true });
const platformConfigsDB = Datastore.create({ filename: path.join(dataDir, 'platform_configs.db'), autoload: true });

// 初始化默认配置
async function initDatabase() {
  // 插入默认配置（如果不存在）
  const siteName = await configsDB.findOne({ key: 'site_name' });
  if (!siteName) {
    await configsDB.insert({ key: 'site_name', value: 'Sub2API 聚合登录', description: '站点名称' });
    await configsDB.insert({ key: 'allow_register', value: '1', description: '是否允许注册' });
    await configsDB.insert({ key: 'default_role', value: 'user', description: '默认用户角色' });
  }
  
  console.log('数据库初始化完成');
}

module.exports = {
  usersDB,
  loginLogsDB,
  configsDB,
  platformConfigsDB,
  initDatabase
};