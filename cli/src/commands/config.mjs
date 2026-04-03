// cli/src/commands/config.mjs
import chalk from 'chalk';
import { spawn } from 'child_process';
import { unlink } from 'fs/promises';
import * as p from '@clack/prompts';
import { platform } from '../platform/index.mjs';
import { ConfigStore } from '../services/config-store.mjs';
import { logger } from '../utils/logger.mjs';

export class ConfigCommands {
  constructor() {
    this._store = null;
  }

  // 延迟获取 store 实例
  get store() {
    if (!this._store) {
      this._store = new ConfigStore();
    }
    return this._store;
  }

  /**
   * 检测代理是否运行（支持跨进程检测）
   * @param {number} port - 代理端口
   * @returns {Promise<boolean>}
   */
  async checkProxyRunning(port) {
    try {
      const response = await fetch(`http://localhost:${port}/health`, {
        signal: AbortSignal.timeout(1000) // 1秒超时
      });
      if (response.ok) {
        const health = await response.json();
        return health.status === 'ok';
      }
    } catch {
      // 代理未运行或无法连接
    }
    return false;
  }

  async list() {
    const configs = await this.store.getAll();
    const currentDefault = await this.store.getDefault();

    console.log(chalk.yellow.bold('\n[可用配置列表]\n'));

    if (configs.length === 0) {
      console.log(chalk.gray('   (没有找到配置文件)'));
      this.store.close();
      process.exit(0);
    }

    for (const config of configs) {
      const isDefault = config.name === currentDefault;
      const marker = isDefault ? chalk.yellow(' * (默认)') : '';
      const model = config.model ? chalk.cyan(` -> ${config.model}`) : '';
      console.log(`   ${chalk.green(config.name)}${marker}${model}`);
    }
    console.log('');

    this.store.close();
    process.exit(0);
  }

  async interactive() {
    const configs = await this.store.getAll();
    const currentDefault = await this.store.getDefault();

    if (configs.length === 0) {
      console.log(chalk.yellow('没有找到配置文件'));
      this.store.close();
      process.exit(0);
    }

    p.intro('选择配置');

    const selected = await p.select({
      message: '选择一个配置',
      options: configs.map(config => ({
        value: config.name,
        label: config.name + (config.name === currentDefault ? ' (当前默认)' : ''),
        hint: config.model || ''
      }))
    });

    if (p.isCancel(selected)) {
      p.cancel('操作已取消');
      this.store.close();
      process.exit(0);
    }

    const setAsDefault = await p.confirm({
      message: `将 ${selected} 设为默认配置？`,
      initialValue: true
    });

    if (p.isCancel(setAsDefault)) {
      p.cancel('操作已取消');
      this.store.close();
      process.exit(0);
    }

    if (setAsDefault) {
      await this.store.setDefault(selected);
      p.log.success(`已将 ${selected} 设为默认配置`);
    }

    const shouldLaunch = await p.confirm({
      message: '启动 Claude Code？',
      initialValue: true
    });

    if (p.isCancel(shouldLaunch)) {
      this.store.close();
      process.exit(0);
    }

    if (shouldLaunch) {
      // 关闭当前 store，launch 会创建新的
      this.store.close();
      await this.launch(selected);
      return;
    }

    this.store.close();
    p.outro('再见！');
    process.exit(0);
  }

  async use(configName) {
    const exists = await this.store.exists(configName);
    if (!exists) {
      logger.error(`配置不存在: ${configName}`);
      console.log(chalk.gray(`   使用 'gnc list' 查看可用配置`));
      this.store.close();
      process.exit(1);
    }
    await this.store.setDefault(configName);
    logger.success(`默认配置已设置为: ${configName}`);
    this.store.close();
    process.exit(0);
  }

  async launch(configName, extraArgs = []) {
    // 创建新的 store 实例，避免依赖外部连接状态
    const store = new ConfigStore();
    await store._ensureReady();

    p.log.step(`正在加载配置: ${configName}`);
    const config = await store.get(configName);

    // 检测代理是否运行（默认端口 3000 或配置中的端口）
    const proxyPort = config.proxy?.port || 3000;
    let useProxy = false;

    const isProxyRunning = await this.checkProxyRunning(proxyPort);
    if (isProxyRunning) {
      useProxy = true;
      p.log.info(`检测到代理服务器运行中 (端口: ${proxyPort})，将使用代理`);

      // 获取真实的 API URL
      const realApiUrl = config.env?.ANTHROPIC_BASE_URL || config.base_url || 'https://api.anthropic.com';

      // 将当前工作目录编码为 base64 作为 workspace
      const workspace = Buffer.from(process.cwd()).toString('base64');

      // 修改 BASE_URL 指向本地代理（完整格式）
      config.env = config.env || {};
      config.env.ANTHROPIC_BASE_URL =
        `http://localhost:${proxyPort}/${configName}/${workspace}/base64/${realApiUrl}`;
    } else {
      p.log.info(`代理服务器未运行 (端口: ${proxyPort})，直连模式`);
    }

    const tempConfigPath = await store.writeTempConfig(config);
    p.log.success(`临时配置文件已生成: ${tempConfigPath}`);

    // 关闭 store 连接
    store.close();

    p.log.step('正在启动 Claude Code...');
    let claude;
    try {
      claude = spawn('claude', ['--settings', tempConfigPath, ...extraArgs], {
        stdio: 'inherit'
      });
    } catch (err) {
      unlink(tempConfigPath).catch(() => {});
      p.log.error('启动失败');
      if (err.code === 'ENOENT') {
        logger.error('未找到 claude 命令');
        console.log(chalk.yellow('   请确保 Claude Code CLI 已安装'));
        process.exit(1);
      }
      throw err;
    }

    claude.on('exit', (code) => {
      p.log.step('清理临时文件...');
      unlink(tempConfigPath).catch(() => {});
      process.exit(code);
    });
  }

  async getDefaultConfigName() {
    return await this.store.getDefault();
  }
}
