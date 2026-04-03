// cli/src/commands/web.mjs
import chalk from 'chalk';
import { existsSync } from 'fs';
import { spawn } from 'child_process';
import { join } from 'path';
import { platform } from '../platform/index.mjs';
import { logger } from '../utils/logger.mjs';

export class WebCommands {
  constructor() {
    this.webDir = join(platform().getConfigDir(), 'web/server');
    this.clientDistDir = join(platform().getConfigDir(), 'web/client/dist');
  }

  async start(options = {}) {
    const port = options.port || '3001';

    if (!existsSync(this.webDir)) {
      logger.error('Web 后端目录不存在');
      console.log(chalk.yellow('   请先安装 Web 后端依赖'));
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

    const protocolRegistered = platform().isProtocolRegistered();
    if (!protocolRegistered) {
      console.log(chalk.yellow('\n[提示] 首次使用"在终端中打开"功能需要注册协议'));
      console.log(chalk.yellow('   请运行: gnc register\n'));
    }

    logger.info(`启动 GNC Web 管理后台 (端口: ${port})...`);

    return new Promise((resolve, reject) => {
      const serverProcess = spawn('npm', ['start'], {
        cwd: this.webDir,
        stdio: 'inherit',
        env: { ...process.env, PORT: port }
      });

      serverProcess.on('error', (err) => {
        logger.error('启动失败: ' + err.message);
        reject(err);
      });

      serverProcess.on('exit', (code) => {
        if (code !== 0) {
          logger.error(`服务器异常退出 (code: ${code})`);
          reject(new Error(`Server exited with code ${code}`));
        } else {
          resolve(true);
        }
      });
    });
  }

  async buildClient() {
    const clientDir = join(platform().getConfigDir(), 'web/client');

    return new Promise((resolve) => {
      const buildProcess = spawn('pnpm', ['run', 'build'], {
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
}
