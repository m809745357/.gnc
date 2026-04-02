// cli/src/commands/proxy.mjs
import chalk from 'chalk';
import { platform } from '../platform/index.mjs';
import { logger } from '../utils/logger.mjs';
import { ConfigStore } from '../services/config-store.mjs';
import { ProxyServer } from '../services/proxy-server.mjs';
import { validateProxyConfig } from '../utils/proxy-validator.mjs';

export class ProxyCommands {
  constructor() {
    this.store = new ConfigStore();
    this.servers = new Map(); // 存储运行中的服务器
  }

  async start(options) {
    const configName = options.config || await this.store.getDefault();

    // 读取配置
    const config = await this.store.get(configName);
    if (!config) {
      logger.error(`配置不存在: ${configName}`);
      return false;
    }

    // 验证代理配置
    let proxyConfig;
    try {
      proxyConfig = await validateProxyConfig(config.proxy || {});
    } catch (error) {
      logger.error(`配置验证失败: ${error.message}`);
      return false;
    }

    // 检查端口
    const port = options.port || proxyConfig.port;

    // 检查是否已有运行中的服务器
    if (this.servers.has(configName)) {
      logger.warn(`代理服务器已在运行: ${configName}`);
      return false;
    }

    // 创建并启动服务器
    const server = new ProxyServer(proxyConfig, configName);

    try {
      await server.start();
      this.servers.set(configName, server);

      logger.success(`代理服务器已启动 (端口: ${port})`);
      console.log(chalk.gray(`   配置: ${configName}`));
      console.log(chalk.gray(`   模式: ${proxyConfig.mode}`));

      return true;
    } catch (error) {
      logger.error(`启动失败: ${error.message}`);
      return false;
    }
  }

  async stop(options) {
    const configName = options.config || await this.store.getDefault();

    const server = this.servers.get(configName);
    if (!server) {
      logger.warn(`代理服务器未运行: ${configName}`);
      return false;
    }

    try {
      await server.stop();
      this.servers.delete(configName);

      logger.success(`代理服务器已停止: ${configName}`);
      return true;
    } catch (error) {
      logger.error(`停止失败: ${error.message}`);
      return false;
    }
  }

  async restart(options) {
    const configName = options.config || await this.store.getDefault();

    // 先停止
    await this.stop({ config: configName });

    // 等待一秒
    await new Promise(resolve => setTimeout(resolve, 1000));

    // 再启动
    return await this.start(options);
  }

  async status(options) {
    const configName = options.config || await this.store.getDefault();

    const server = this.servers.get(configName);

    console.log(chalk.yellow.bold('\n[代理服务器状态]\n'));

    if (server) {
      const stats = server.metrics.getStats();

      console.log(`   ${chalk.green('●')} 运行中`);
      console.log(`   配置: ${configName}`);
      console.log(`   模式: ${server.config.mode}`);
      console.log(`   端口: ${server.config.port}`);
      console.log('');
      console.log(`   运行时间: ${stats.uptimeHuman}`);
      console.log(`   请求总数: ${stats.requests.total}`);
      console.log(`   成功率: ${(stats.requests.successRate * 100).toFixed(1)}%`);
      console.log(`   缓存命中率: ${(stats.cache.hitRate * 100).toFixed(1)}%`);
    } else {
      console.log(`   ${chalk.gray('○')} 未运行`);
      console.log(chalk.gray(`   运行 "gnc proxy start --config ${configName}" 启动`));
    }

    console.log('');
  }

  async cacheClear(options) {
    const configName = options.config || await this.store.getDefault();
    const server = this.servers.get(configName);

    if (!server) {
      logger.error(`代理服务器未运行: ${configName}`);
      return false;
    }

    await server.cache.clear();
    logger.success('缓存已清除');
    return true;
  }

  async cacheStats(options) {
    const configName = options.config || await this.store.getDefault();
    const server = this.servers.get(configName);

    if (!server) {
      logger.error(`代理服务器未运行: ${configName}`);
      return false;
    }

    const stats = await server.cache.getStats();

    console.log(chalk.yellow.bold('\n[缓存统计]\n'));
    console.log(`   总数: ${stats.total}`);
    console.log(`   活跃: ${stats.active}`);
    console.log(`   过期: ${stats.expired}`);
    console.log(`   命中率: ${(stats.hitRate * 100).toFixed(1)}%`);
    console.log('');

    return true;
  }

  async mockEnable(options) {
    const configName = options.config || await this.store.getDefault();
    const server = this.servers.get(configName);

    if (!server) {
      logger.error(`代理服务器未运行: ${configName}`);
      return false;
    }

    server.mock.enabled = true;
    logger.success('Mock 模式已启用');
    return true;
  }

  async mockDisable(options) {
    const configName = options.config || await this.store.getDefault();
    const server = this.servers.get(configName);

    if (!server) {
      logger.error(`代理服务器未运行: ${configName}`);
      return false;
    }

    server.mock.enabled = false;
    logger.success('Mock 模式已禁用');
    return true;
  }

  async logs(options) {
    const configName = options.config || await this.store.getDefault();
    const server = this.servers.get(configName);
    const limit = options.limit || 100;

    if (!server) {
      logger.error(`代理服务器未运行: ${configName}`);
      return false;
    }

    try {
      const logs = server.db.db.prepare(
        'SELECT * FROM proxy_logs ORDER BY timestamp DESC LIMIT ?'
      ).all(limit);

      console.log(chalk.yellow.bold(`\n[最近 ${logs.length} 条日志]\n`));

      for (const log of logs) {
        const statusColor = log.status_code >= 200 && log.status_code < 300 ? chalk.green :
                          log.status_code >= 400 ? chalk.red : chalk.yellow;
        const time = new Date(log.timestamp).toLocaleTimeString('zh-CN');
        const cached = log.cached ? chalk.gray('[缓存]') : '';

        console.log(`   ${chalk.gray(time)} ${statusColor(log.status_code)} ${log.method} ${log.url.substring(0, 50)}... ${cached}`);
        if (log.response_time_ms) {
          console.log(`   ${chalk.gray(`└─ ${log.response_time_ms}ms`)}`);
        }
      }

      console.log('');
      return true;
    } catch (error) {
      logger.error(`读取日志失败: ${error.message}`);
      return false;
    }
  }
}
