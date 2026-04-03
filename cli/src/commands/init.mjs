// cli/src/commands/init.mjs
import { writeFile, mkdir } from 'fs/promises';
import { existsSync } from 'fs';
import { join } from 'path';
import { homedir } from 'os';
import chalk from 'chalk';

const CONFIG_DIR = join(homedir(), '.gnc');
const CONFIG_PATH = join(CONFIG_DIR, 'config.yaml');

const DEFAULT_CONFIG = `# GNC 配置文件
# MySQL 数据库配置

mysql:
  host: localhost
  port: 3306
  user: gnc_user
  password: your_password_here
  database: gnc_database

  pool:
    connectionLimit: 10
    queueLimit: 0
    waitForConnections: true
    enableKeepAlive: true
    keepAliveInitialDelay: 0
`;

async function initConfig() {
  // 检查配置是否已存在
  if (existsSync(CONFIG_PATH)) {
    console.log(chalk.yellow('配置文件已存在:'), CONFIG_PATH);
    console.log(chalk.gray('如需重新配置，请手动编辑该文件'));
    return false;
  }

  try {
    // 创建配置目录
    await mkdir(CONFIG_DIR, { recursive: true });

    // 写入默认配置
    await writeFile(CONFIG_PATH, DEFAULT_CONFIG, 'utf-8');

    console.log(chalk.green('✓ 配置文件已创建:'), CONFIG_PATH);
    console.log('');
    console.log(chalk.yellow('下一步:'));
    console.log(chalk.gray('  1. 编辑配置文件，设置 MySQL 连接信息'));
    console.log(chalk.gray('  2. 确保 MySQL 服务器正在运行'));
    console.log(chalk.gray('  3. 运行命令: gnc proxy start'));

    return true;
  } catch (error) {
    console.error(chalk.red('创建配置文件失败:'), error.message);
    return false;
  }
}

export { initConfig };
