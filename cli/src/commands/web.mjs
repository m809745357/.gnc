// cli/src/commands/web.mjs
import chalk from 'chalk';
import { existsSync } from 'fs';
import { spawn } from 'child_process';
import { join, dirname, resolve } from 'path';
import { platform } from '../platform/index.mjs';
import { logger } from '../utils/logger.mjs';
import { checkPortAvailable, PidManager } from '../utils/port-checker.mjs';
import { DaemonManager } from '../utils/daemon-manager.mjs';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

export class WebCommands {
  constructor() {
    this.projectRoot = resolve(join(__dirname, '../..'));

    // 开发环境：使用项目目录
    this.devWebDir = join(this.projectRoot, 'web/server');
    this.devClientDir = join(this.projectRoot, 'web/client/dist');

    // 生产环境：使用配置目录
    const configDir = platform().getConfigDir();
    this.prodWebDir = join(configDir, 'web/server');
    this.prodClientDir = join(configDir, 'web/client/dist');

    // 智能选择工作目录
    if (existsSync(this.devWebDir)) {
      this.webDir = this.devWebDir;
      this.clientDistDir = this.devClientDir;
      this.isDev = true;
    } else {
      this.webDir = this.prodWebDir;
      this.clientDistDir = this.prodClientDir;
      this.isDev = false;
    }
  }

  async start(options = {}) {
    const port = options.port || '3001';
    const daemon = options.daemon || false;

    if (!existsSync(this.webDir)) {
      logger.error('Web 后端目录不存在');
      console.log('');
      console.log(chalk.yellow('生产环境配置步骤：'));
      console.log(chalk.gray('1. 克隆仓库到本地'));
      console.log(chalk.gray('2. 运行: cd web/server && npm install'));
      console.log(chalk.gray('3. 运行: cd web/client && npm install && npm run build'));
      console.log(chalk.gray('4. 运行: gnc web'));
      console.log('');
      console.log(chalk.green('或者用 npx 直接运行：'));
      console.log(chalk.gray('npx --directory ./web/server npm start'));
      console.log('');
      return false;
    }

    if (!existsSync(this.clientDistDir)) {
      logger.warning('前端尚未构建，正在构建...');
      const buildSuccess = await this.buildClient();
      if (!buildSuccess) {
        logger.error('前端构建失败');
        return false;
      }
    }

    // 检查端口是否被占用
    const portCheck = await checkPortAvailable(port);
    if (!portCheck.available) {
      logger.error(`端口 ${port} 已被占用 (PID: ${portCheck.pid})`);
      console.log('');
      console.log(chalk.yellow('解决方案：'));
      console.log(chalk.gray('1. 停止占用端口的进程: taskkill /F /PID ' + portCheck.pid));
      console.log(chalk.gray('2. 或者使用其他端口: gnc web start -p 3002'));
      return false;
    }

    // 检查 PID 文件和进程状态（使用端口作为服务名）
    const pidManager = new PidManager(`web-server-${port}`);
    const status = await pidManager.getStatus();

    if (status.running) {
      logger.warning(`Web 管理后台已在端口 ${port} 运行 (PID: ${status.pid})`);
      console.log(chalk.gray(`   访问地址: http://localhost:${port}`));
      console.log(chalk.gray(`   如需重启，请先运行: gnc svc stop web -p ${port}`));
      return false;
    }

    const protocolRegistered = platform().isProtocolRegistered();
    if (!protocolRegistered && !daemon) {
      console.log(chalk.yellow('\n[提示] 首次使用"在终端中打开"功能需要注册协议'));
      console.log(chalk.yellow('   请运行: gnc register\n'));
    }

    // 守护进程模式
    if (daemon) {
      return await this.startDaemon(port);
    }

    // 前台模式
    return await this.startForeground(port, pidManager);
  }

  /**
   * 前台模式启动
   */
  async startForeground(port, pidManager) {
    logger.info(`启动 GNC Web 管理后台 (端口: ${port})...`);

    return new Promise((resolve, reject) => {
      const serverProcess = spawn('npm', ['start'], {
        cwd: this.webDir,
        stdio: 'inherit',
        env: { ...process.env, PORT: port }
      });

      // 记录 PID
      serverProcess.on('spawn', () => {
        pidManager.writePid(serverProcess.pid);
      });

      serverProcess.on('error', async (err) => {
        await pidManager.removePid();
        logger.error('启动失败: ' + err.message);
        reject(err);
      });

      serverProcess.on('exit', async (code) => {
        await pidManager.removePid();
        if (code !== 0) {
          logger.error(`服务器异常退出 (code: ${code})`);
          reject(new Error(`Server exited with code ${code}`));
        } else {
          resolve(true);
        }
      });
    });
  }

  /**
   * 守护进程模式启动
   */
  async startDaemon(port) {
    logger.info(`以守护进程方式启动 GNC Web 管理后台 (端口: ${port})...`);

    const daemonManager = new DaemonManager(`web-server-${port}`);

    try {
      const result = await daemonManager.start('npm', ['start'], {
        cwd: this.webDir,
        env: { PORT: port }
      });

      logger.success(`守护进程已启动 (PID: ${result.pid})`);
      console.log(chalk.gray(`   访问地址: http://localhost:${port}`));
      console.log(chalk.gray(`   日志文件: ${result.logPaths.stdout}`));
      console.log('');
      console.log(chalk.yellow('提示：'));
      console.log(chalk.gray('   查看日志: gnc svc logs web'));
      console.log(chalk.gray('   查看状态: gnc svc status web'));
      console.log(chalk.gray('   停止服务: gnc svc stop web'));

      return true;
    } catch (error) {
      logger.error('守护进程启动失败: ' + error.message);
      return false;
    }
  }

  async buildClient() {
    const clientDir = this.isDev
      ? join(this.projectRoot, 'web/client')
      : join(platform().getConfigDir(), 'web/client');

    return new Promise((resolve) => {
      const buildProcess = spawn('npm', ['run', 'build'], {
        cwd: clientDir,
        stdio: 'inherit'
      });

      buildProcess.on('error', () => {
        resolve(false);
      });

      buildProcess.on('exit', (code) => {
        if (code === 0) {
          logger.success('前端构建完成');
          resolve(true);
        } else {
          resolve(false);
        }
      });
    });
  }

  async install() {
    const { symlinkSync, mkdirSync, existsSync } = await import('fs');
    const { join } = await import('path');

    const targetDir = platform().getConfigDir();
    const targetWebDir = join(targetDir, 'web');

    logger.info(`创建符号链接: ${targetWebDir} -> ${this.projectRoot}/web`);

    try {
      // 创建目标目录
      if (!existsSync(targetWebDir)) {
        mkdirSync(targetDir, { recursive: true });
      }

      // 创建符号链接（Windows 需要 junction）
      try {
        if (process.platform === 'win32') {
          symlinkSync(join(this.projectRoot, 'web'), targetWebDir, 'junction');
        } else {
          symlinkSync(join(this.projectRoot, 'web'), targetWebDir);
        }
        logger.success('符号链接创建成功');
      } catch (error) {
        if (error.code === 'EEXIST') {
          logger.warning('符号链接已存在');
        } else {
          throw error;
        }
      }

      console.log('');
      logger.success('Web 管理后台链接完成！');
      console.log(chalk.yellow('\n接下来请安装依赖：'));
      console.log(chalk.gray(`   cd ${join(this.projectRoot, 'web/server')} && npm install`));
      console.log(chalk.gray(`   cd ${join(this.projectRoot, 'web/client')} && npm install`));
      console.log(chalk.gray(`   cd ${join(this.projectRoot, 'web/client')} && npm run build`));
      console.log('');
      console.log(chalk.green('启动服务：'));
      console.log(chalk.gray('   gnc web start'));
      console.log(chalk.gray('   或 npx --directory ./web/server npm start'));
      console.log('');

    } catch (error) {
      logger.error(`安装失败: ${error.message}`);
      return false;
    }

    return true;
  }

  async stop(options = {}) {
    const port = options.port || '3001';
    const { execSync } = await import('child_process');

    try {
      const pidManager = new PidManager(`web-server-${port}`);
      const status = await pidManager.getStatus();

      if (!status.running) {
        logger.info(`Web 管理后台未在端口 ${port} 运行`);
        return true;
      }

      logger.info(`正在停止 Web 管理后台 (PID: ${status.pid}, 端口: ${port})...`);

      if (process.platform === 'win32') {
        execSync(`taskkill /F /PID ${status.pid}`, { stdio: 'ignore' });
      } else {
        execSync(`kill ${status.pid}`, { stdio: 'ignore' });
      }

      await pidManager.removePid();
      logger.success('Web 管理后台已停止');
      return true;
    } catch (error) {
      logger.error(`停止失败: ${error.message}`);
      return false;
    }
  }

  async status(options = {}) {
    const port = options.port || '3001';

    try {
      const pidManager = new PidManager(`web-server-${port}`);
      const status = await pidManager.getStatus();

      if (status.running) {
        logger.success(`Web 管理后台正在运行 (PID: ${status.pid}, 端口: ${port})`);
        console.log(chalk.green(`   访问地址: http://localhost:${port}`));
      } else {
        logger.warning(`Web 管理后台未在端口 ${port} 运行`);
        console.log(chalk.gray(`   启动命令: gnc web start${port !== '3001' ? ' -p ' + port : ''}`));
      }

      return true;
    } catch (error) {
      logger.error(`检查状态失败: ${error.message}`);
      return false;
    }
  }

  /**
   * 查看日志
   */
  async logs(options = {}) {
    const port = options.port || '3001';
    const lines = options.lines || 100;
    const follow = options.follow || false;

    const daemonManager = new DaemonManager(`web-server-${port}`);
    const status = await daemonManager.getStatus();

    if (!status.running) {
      logger.warning('Web 管理后台未运行');
      return false;
    }

    try {
      const logs = await daemonManager.readLogs({ lines, type: 'stdout' });

      console.log(chalk.yellow.bold(`\n[Web 管理后台日志 - 端口 ${port}]\n`));
      console.log(logs.stdout || '(无日志)');
      console.log('');

      if (follow) {
        console.log(chalk.gray('提示: 使用 Ctrl+C 退出日志跟踪'));
        console.log(chalk.gray('或者运行: tail -f ~/.gnc/logs/web-server-' + port + '.log\n'));
      }

      return true;
    } catch (error) {
      logger.error(`读取日志失败: ${error.message}`);
      return false;
    }
  }
}
