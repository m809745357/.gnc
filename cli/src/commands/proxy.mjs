// cli/src/commands/proxy.mjs
import chalk from 'chalk';
import { platform } from '../platform/index.mjs';
import { logger } from '../utils/logger.mjs';
import { ConfigStore } from '../services/config-store.mjs';
import { ProxyServer } from '../services/proxy-server.mjs';
import { validateProxyConfig } from '../utils/proxy-validator.mjs';
import { checkPortAvailable, PidManager } from '../utils/port-checker.mjs';
import { DaemonManager } from '../utils/daemon-manager.mjs';
import { getPool } from '../services/mysql-pool.mjs';

export class ProxyCommands {
  constructor() {
    this._store = null;
    this.servers = new Map(); // 存储运行中的服务器
  }

  get store() {
    if (!this._store) {
      this._store = new ConfigStore();
    }
    return this._store;
  }

  /**
   * 检查代理是否运行（通过 PID 文件和健康检查）
   */
  async checkProxyRunning(port) {
    // 先检查 PID 文件
    const pidManager = new PidManager(`proxy-server-${port}`);
    const status = await pidManager.getStatus();

    if (!status.running) {
      return false;
    }

    // 再检查健康端点
    try {
      const response = await fetch(`http://localhost:${port}/health`, {
        signal: AbortSignal.timeout(1000)
      });
      if (response.ok) {
        const health = await response.json();
        return health.status === 'ok';
      }
    } catch {
      // 健康检查失败，可能进程已死，清理 PID
      await pidManager.removePid();
    }
    return false;
  }

  async start(options) {
    const port = options.port || 3000;
    const daemon = options.daemon || false;

    // 检查是否已在运行（通过 PID 文件和健康检查）
    const isRunning = await this.checkProxyRunning(port);
    if (isRunning) {
      logger.warn(`代理服务器已在运行 (端口: ${port})`);
      console.log(chalk.gray(`   访问地址: http://localhost:${port}`));
      console.log(chalk.gray(`   如需重启，请先运行: gnc svc stop proxy -p ${port}`));
      process.exit(0);
    }

    // 检查端口是否被占用
    const portCheck = await checkPortAvailable(port);
    if (!portCheck.available) {
      logger.error(`端口 ${port} 已被占用 (PID: ${portCheck.pid})`);
      console.log('');
      console.log(chalk.yellow('解决方案：'));
      console.log(chalk.gray(`1. 停止占用端口的进程: taskkill /F /PID ${portCheck.pid}`));
      console.log(chalk.gray(`2. 或者使用其他端口: gnc proxy start -p 3001`));
      process.exit(1);
    }

    // 使用默认代理配置
    const defaultProxyConfig = {
      port,
      mode: 'standalone',
      logging: { enabled: true, level: 'info' },
      cache: { enabled: true, ttl: 3600 },
      rateLimit: { enabled: false }
    };

    // 守护进程模式
    if (daemon) {
      return await this.startDaemon(port, defaultProxyConfig);
    }

    // 前台模式
    const server = new ProxyServer(defaultProxyConfig, 'global');

    try {
      await server.start();
      this.servers.set('global', server);

      logger.success(`代理服务器已启动 (端口: ${port})`);
      console.log(chalk.gray(`   模式: 全局代理，为所有配置提供服务`));

      // 持续运行，不退出
      return true;
    } catch (error) {
      logger.error(`启动失败: ${error.message}`);
      if (error.code === 'EADDRINUSE') {
        logger.error(`端口 ${port} 已被占用`);
        console.log(chalk.yellow(`   请先停止占用的进程或使用其他端口: gnc proxy start -p 3001`));
      }
      process.exit(1);
    }
  }

  /**
   * 守护进程模式启动
   */
  async startDaemon(port, config) {
    logger.info(`以守护进程方式启动代理服务器 (端口: ${port})...`);

    const daemonManager = new DaemonManager(`proxy-server-${port}`);

    try {
      // 直接启动 gnc proxy，但移除 --daemon 选项避免循环
      const result = await daemonManager.start('gnc', ['proxy', 'start', '-p', String(port)], {
        cwd: process.cwd(),
        env: { ...process.env }
      });

      logger.success(`守护进程已启动 (PID: ${result.pid})`);
      console.log(chalk.gray(`   代理地址: http://localhost:${port}`));
      console.log(chalk.gray(`   日志文件: ${result.logPaths.stdout}`));
      console.log('');
      console.log(chalk.yellow('提示：'));
      console.log(chalk.gray('   查看日志: gnc svc logs proxy'));
      console.log(chalk.gray('   查看状态: gnc svc status proxy'));
      console.log(chalk.gray('   停止服务: gnc svc stop proxy'));

      return true;
    } catch (error) {
      logger.error('守护进程启动失败: ' + error.message);
      return false;
    }
  }

  async stop(options) {
    const port = options.port || 3000;
    const { execSync } = await import('child_process');

    try {
      const pidManager = new PidManager(`proxy-server-${port}`);
      const status = await pidManager.getStatus();

      if (!status.running) {
        logger.info(`代理服务器未在端口 ${port} 运行`);
        process.exit(0);
      }

      logger.info(`正在停止代理服务器 (PID: ${status.pid}, 端口: ${port})...`);

      if (process.platform === 'win32') {
        execSync(`taskkill /F /PID ${status.pid}`, { stdio: 'ignore' });
      } else {
        execSync(`kill ${status.pid}`, { stdio: 'ignore' });
      }

      await pidManager.removePid();
      logger.success('代理服务器已停止');
      process.exit(0);
    } catch (error) {
      logger.error(`停止失败: ${error.message}`);
      process.exit(1);
    }
  }

  async restart(options) {
    const port = options.port || 3000;

    // 先停止
    await this.stop({ port });

    // 等待一秒
    await new Promise(resolve => setTimeout(resolve, 1000));

    // 再启动（start 会持续运行，不退出）
    return await this.start(options);
  }

  async status(options) {
    const port = options.port || 3000;
    const isRunning = await this.checkProxyRunning(port);

    console.log(chalk.yellow.bold('\n[代理服务器状态]\n'));

    if (isRunning) {
      console.log(`   ${chalk.green('●')} 运行中`);
      console.log(`   端口: ${port}`);
      console.log(chalk.green(`   访问地址: http://localhost:${port}`));
    } else {
      console.log(`   ${chalk.gray('○')} 未运行`);
      console.log(chalk.gray(`   启动命令: gnc proxy start${port !== 3000 ? ' -p ' + port : ''}`));
    }

    console.log('');
    process.exit(0);
  }

  async cacheClear(options) {
    const port = options.port || 3000;
    const pidManager = new PidManager(`proxy-server-${port}`);
    const isRunning = await pidManager.isRunning();

    if (!isRunning) {
      logger.error(`代理服务器未运行`);
      process.exit(1);
    }

    // 直接通过数据库清除缓存
    const pool = getPool();
    await pool.execute('DELETE FROM proxy_cache');
    logger.success('缓存已清除');
    process.exit(0);
  }

  async cacheStats(options) {
    const port = options.port || 3000;
    const pidManager = new PidManager(`proxy-server-${port}`);
    const isRunning = await pidManager.isRunning();

    if (!isRunning) {
      logger.error(`代理服务器未运行`);
      process.exit(1);
    }

    // 直接从数据库获取统计
    const pool = getPool();
    const [totalResult] = await pool.execute('SELECT COUNT(*) as total FROM proxy_cache');
    const [expiredResult] = await pool.execute(
      'SELECT COUNT(*) as expired FROM proxy_cache WHERE expires_at < ?',
      [Date.now()]
    );
    const [hitResult] = await pool.execute('SELECT SUM(hit_count) as hits FROM proxy_cache');

    const total = totalResult[0].total;
    const expired = expiredResult[0].expired;
    const hits = hitResult[0].hits || 0;
    const active = total - expired;

    console.log(chalk.yellow.bold('\n[缓存统计]\n'));
    console.log(`   总数: ${total}`);
    console.log(`   活跃: ${active}`);
    console.log(`   过期: ${expired}`);
    console.log(`   命中率: ${total > 0 ? ((hits / total) * 100).toFixed(1) : 0}%`);
    console.log('');

    process.exit(0);
  }

  async mockEnable(options) {
    logger.warn('Mock 模式需要通过配置文件启用');
    process.exit(0);
  }

  async mockDisable(options) {
    logger.warn('Mock 模式需要通过配置文件禁用');
    process.exit(0);
  }

  async logs(options) {
    const limit = options.limit || 100;
    const port = options.port || 3000;
    const daemon = options.daemon || false;

    // 守护进程模式：读取日志文件
    if (daemon) {
      const daemonManager = new DaemonManager(`proxy-server-${port}`);
      const status = await daemonManager.getStatus();

      if (!status.running) {
        logger.warning('代理服务器未运行');
        process.exit(1);
      }

      try {
        const logs = await daemonManager.readLogs({ lines: limit, type: 'stdout' });

        console.log(chalk.yellow.bold(`\n[代理服务器日志 - 端口 ${port}]\n`));
        console.log(logs.stdout || '(无日志)');
        console.log('');

        process.exit(0);
      } catch (error) {
        logger.error(`读取日志失败: ${error.message}`);
        process.exit(1);
      }
    }

    // 数据库模式：从数据库读取日志
    const pool = getPool();

    try {
      const [rows] = await pool.execute(
        'SELECT * FROM proxy_logs ORDER BY timestamp DESC LIMIT ?',
        [limit]
      );

      console.log(chalk.yellow.bold(`\n[最近 ${rows.length} 条日志]\n`));

      for (const log of rows) {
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
      process.exit(0);
    } catch (error) {
      logger.error(`读取日志失败: ${error.message}`);
      process.exit(1);
    }
  }
}
