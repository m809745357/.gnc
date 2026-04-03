// cli/src/config/database.js
import { readFileSync, existsSync } from 'fs';
import { join } from 'path';
import { homedir } from 'os';
import yaml from 'js-yaml';

const CONFIG_PATH = join(homedir(), '.gnc', 'config.yaml');

let config = null;

function loadConfig() {
  if (config) {
    return config;
  }

  // 默认配置
  config = {
    mysql: {
      host: 'localhost',
      port: 3306,
      user: 'gnc_user',
      password: '',
      database: 'gnc_database',
      pool: {
        connectionLimit: 10,
        queueLimit: 0,
        waitForConnections: true,
        enableKeepAlive: true,
        keepAliveInitialDelay: 0
      }
    }
  };

  // 从 YAML 文件加载配置
  if (existsSync(CONFIG_PATH)) {
    try {
      const fileContent = readFileSync(CONFIG_PATH, 'utf-8');
      const userConfig = yaml.load(fileContent);

      // 合并用户配置
      if (userConfig.mysql) {
        config.mysql = { ...config.mysql, ...userConfig.mysql };
        if (userConfig.mysql.pool) {
          config.mysql.pool = { ...config.mysql.pool, ...userConfig.mysql.pool };
        }
      }
    } catch (error) {
      console.warn(`[Config] 加载配置文件失败: ${error.message}`);
    }
  } else {
    console.log(`[Config] 配置文件不存在: ${CONFIG_PATH}`);
    console.log(`[Config] 使用默认配置: MySQL @ localhost`);
  }

  return config;
}

export default loadConfig().mysql;
