// cli/src/commands/protocol.mjs
import chalk from 'chalk';
import { platform } from '../platform/index.mjs';
import { logger } from '../utils/logger.mjs';

export class ProtocolCommands {

  async register() {
    const platformInstance = platform();

    logger.info('正在注册 gnc:// 协议...');

    // protocol-registry 需要 handler 脚本路径
    // 我们创建一个简单的处理脚本
    const handlerPath = await this.createHandlerScript();

    const success = await platformInstance.registerProtocol({
      handlerPath
    });

    if (success) {
      logger.success('gnc:// 协议注册成功');
      console.log(chalk.gray('   现在可以从浏览器中使用 gnc:// 协议打开 GNC'));
    } else {
      logger.error('协议注册失败');
      process.exit(1);
    }

    process.exit(0);
  }

  async unregister() {
    const platformInstance = platform();

    logger.info('正在注销 gnc:// 协议...');

    const success = await platformInstance.unregisterProtocol();

    if (success) {
      logger.success('gnc:// 协议已注销');
    } else {
      logger.error('协议注销失败');
      process.exit(1);
    }

    process.exit(0);
  }

  async status() {
    const platformInstance = platform();

    const isRegistered = platformInstance.isProtocolRegistered();

    console.log(chalk.yellow.bold('\n[协议注册状态]\n'));

    if (isRegistered) {
      console.log(`   ${chalk.green('✓')} gnc:// 协议已注册`);
    } else {
      console.log(`   ${chalk.gray('○')} gnc:// 协议未注册`);
      console.log(chalk.gray('   运行 "gnc register" 进行注册'));
    }
    console.log('');

    process.exit(0);
  }

  async createHandlerScript() {
    // 协议处理器脚本路径
    // protocol-registry 会使用这个脚本处理 gnc:// URL
    const { join } = await import('path');
    const { writeFile } = await import('fs/promises');

    const handlerScript = `#!/usr/bin/env node
// GNC Protocol Handler
const url = process.argv[2]; // gnc://...

// 提取协议参数并启动 GNC Web 管理后台
const { spawn } = require('child_process');

// 启动 gnc web 命令
const gnc = spawn('gnc', ['web'], {
  stdio: 'inherit'
});

gnc.on('error', (err) => {
  console.error('Failed to launch GNC:', err.message);
  process.exit(1);
});
`;

    const handlerPath = join(platform().getConfigDir(), 'scripts', 'protocol-handler.js');

    // 确保目录存在
    const { ensureDir } = await import('../utils/path.mjs');
    await ensureDir(join(platform().getConfigDir(), 'scripts'));

    await writeFile(handlerPath, handlerScript, 'utf-8');

    return handlerPath;
  }
}
