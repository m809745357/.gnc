// cli/src/index.mjs
import { Command } from 'commander';
import { ConfigCommands } from './commands/config.mjs';
import { WebCommands } from './commands/web.mjs';
import { ProtocolCommands } from './commands/protocol.mjs';
import { ProxyCommands } from './commands/proxy.mjs';
import { notifyCommand } from './commands/notify.mjs';
import { dialogueCommand } from './commands/dialogue.mjs';
import { initConfig } from './commands/init.mjs';
import { runMigrations } from './scripts/migrate-mysql.mjs';
import { platform } from './platform/index.mjs';
import { logger } from './utils/logger.mjs';

const program = new Command();

program
  .name('gnc')
  .description('GNC 配置管理工具')
  .version('1.0.0');

const configCommands = new ConfigCommands();
const webCommands = new WebCommands();
const protocolCommands = new ProtocolCommands();
const proxyCommands = new ProxyCommands();

program
  .argument('[config]', '配置名称')
  .allowUnknownOption(true)
  .action(async (configName, options) => {
    // 如果没有提供任何参数，显示帮助
    if (!configName && process.argv.length <= 2) {
      program.help();
      return;
    }

    const name = configName || await configCommands.getDefaultConfigName();
    const extraArgs = process.argv.slice(3);
    await configCommands.launch(name, extraArgs);
  });

program
  .command('list')
  .alias('ls')
  .description('列出所有可用配置')
  .action(() => configCommands.list());

program
  .command('select')
  .alias('i')
  .description('交互式选择配置')
  .action(() => configCommands.interactive());

program
  .command('use <config>')
  .description('设置默认配置')
  .action((config) => configCommands.use(config));

program
  .command('web')
  .description('启动 Web 管理后台')
  .option('-p, --port <number>', '端口号', '3001')
  .action((options) => webCommands.start(options));

// ============ 初始化命令 ============

program
  .command('init')
  .description('初始化配置文件')
  .action(async () => {
    const success = await initConfig();
    process.exit(success ? 0 : 1);
  });

// ============ 数据库迁移命令 ============

program
  .command('migrate')
  .description('执行数据库迁移')
  .action(async () => {
    try {
      await runMigrations();
      process.exit(0);
    } catch (error) {
      logger.error(`迁移失败: ${error.message}`);
      process.exit(1);
    }
  });

// ============ 协议注册命令 ============

program
  .command('register')
  .description('注册 gnc:// 协议')
  .action(async () => {
    const platformInstance = platform();

    if (!platformInstance.supports('protocol')) {
      logger.error(`当前平台 (${platformInstance.getName()}) 不支持协议注册`);
      process.exit(1);
    }

    await protocolCommands.register();
  });

program
  .command('unregister')
  .description('注销 gnc:// 协议')
  .action(async () => {
    const platformInstance = platform();

    if (!platformInstance.supports('protocol')) {
      logger.error(`当前平台 (${platformInstance.getName()}) 不支持协议注册`);
      process.exit(1);
    }

    await protocolCommands.unregister();
  });

program
  .command('protocol-status')
  .description('查看协议注册状态')
  .action(() => protocolCommands.status());

// ============ 通知命令 ============

program
  .command('notify')
  .description('发送系统通知')
  .option('-t, --type <type>', '通知类型')
  .option('-m, --message <message>', '通知消息')
  .option('-w, --workspace <workspace>', '工作区')
  .action((options) => notifyCommand(options));

program
  .command('dialogue')
  .description('记录用户对话')
  .action(() => dialogueCommand());

// ============ 代理命令 ============

const proxyCmd = program
  .command('proxy')
  .description('代理服务器相关命令');

const proxySubCommands = [
  { name: 'start', desc: '启动代理服务器', action: (opts) => proxyCommands.start(opts) },
  { name: 'stop', desc: '停止代理服务器', action: (opts) => proxyCommands.stop(opts) },
  { name: 'restart', desc: '重启代理服务器', action: (opts) => proxyCommands.restart(opts) },
  { name: 'status', desc: '查看代理服务器状态', action: (opts) => proxyCommands.status(opts) },
];

for (const cmd of proxySubCommands) {
  proxyCmd.command(cmd.name).description(cmd.desc)
    .option('-p,--port <number>', '端口号')
    .action(cmd.action);
}

// 缓存子命令
proxyCmd.command('cache-clear').description('清除代理缓存').action((opts)=>proxyCommands.cacheClear(opts));
proxyCmd.command('cache-stats').description('查看缓存统计').action((opts)=>proxyCommands.cacheStats(opts));

// Mock 子命令
proxyCmd.command('mock-enable').description('启用 Mock 模式').action((opts)=>proxyCommands.mockEnable(opts));
proxyCmd.command('mock-disable').description('禁用 Mock 模式').action((opts)=>proxyCommands.mockDisable(opts));

// 日志命令
proxyCmd.command('logs').description('查看代理日志').option('-l,--limit <number>','显示条数','100').action((opts)=>proxyCommands.logs(opts));

program.parse();
