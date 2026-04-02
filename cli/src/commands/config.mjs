// cli/src/commands/config.mjs
import chalk from 'chalk';
import { spawn } from 'child_process';
import { unlink } from 'fs/promises';
import { platform } from '../platform/index.mjs';
import { ConfigStore } from '../services/config-store.mjs';
import { logger } from '../utils/logger.mjs';

export class ConfigCommands {
  constructor() {
    this.store = new ConfigStore();
  }

  async list() {
    const configs = await this.store.getAll();
    const currentDefault = await this.store.getDefault();

    console.log(chalk.yellow.bold('\n[可用配置列表]\n'));

    if (configs.length === 0) {
      console.log(chalk.gray('   (没有找到配置文件)'));
      return;
    }

    for (const config of configs) {
      const isDefault = config.name === currentDefault;
      const marker = isDefault ? chalk.yellow(' * (默认)') : '';
      const model = config.model ? chalk.cyan(` -> ${config.model}`) : '';
      console.log(`   ${chalk.green(config.name)}${marker}${model}`);
    }
    console.log('');
  }

  async use(configName) {
    const exists = await this.store.exists(configName);
    if (!exists) {
      logger.error(`配置不存在: ${configName}`);
      console.log(chalk.gray(`   使用 'gnc list' 查看可用配置`));
      process.exit(1);
    }
    await this.store.setDefault(configName);
    logger.success(`默认配置已设置为: ${configName}`);
  }

  async launch(configName, extraArgs = []) {
    const config = await this.store.get(configName);
    const tempConfigPath = await this.store.writeTempConfig(config);

    let claude;
    try {
      claude = spawn('claude', ['--settings', tempConfigPath, ...extraArgs], {
        stdio: 'inherit'
      });
    } catch (err) {
      unlink(tempConfigPath).catch(() => {});
      if (err.code === 'ENOENT') {
        logger.error('未找到 claude 命令');
        console.log(chalk.yellow('   请确保 Claude Code CLI 已安装'));
        process.exit(1);
      }
      throw err;
    }

    claude.on('exit', (code) => {
      unlink(tempConfigPath).catch(() => {});
      process.exit(code);
    });
  }

  async getDefaultConfigName() {
    return await this.store.getDefault();
  }
}
