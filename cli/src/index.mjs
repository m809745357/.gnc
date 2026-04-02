// cli/src/index.mjs
import { Command } from 'commander';
import { ConfigCommands } from './commands/config.mjs';
import { WebCommands } from './commands/web.mjs';
import { ProtocolCommands } from './commands/protocol.mjs';
import { ProxyCommands } from './commands/proxy.mjs';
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
  .argument('[config]', '配置名称，不指定则使用默认配置')
  .allowUnknownOption(true)
  .action(async (configName, options) => {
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
  .command('use <config>')
  .description('设置默认配置')
  .action((config) => configCommands.use(config));

program
  .command('web')
  .description('启动 Web 管理后台')
  .option('-p, --port <number>', '端口号', '3000')
  .action((options) => webCommands.start(options));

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

// ============ 代理命令 ============

program
  .command('proxy start')
  .description('启动代理服务器')
  .option('-c, --config <name>', '配置名称')
  .option('-p, --port <number>', '端口号')
  .action((options) => proxyCommands.start(options));

program
  .command('proxy stop')
  .description('停止代理服务器')
  .option('-c, --config <name>', '配置名称')
  .action((options) => proxyCommands.stop(options));

program
  .command('proxy restart')
  .description('重启代理服务器')
  .option('-c, --config <name>', '配置名称')
  .action((options) => proxyCommands.restart(options));

program
  .command('proxy status')
  .description('查看代理服务器状态')
  .option('-c, --config <name>', '配置名称')
  .action((options) => proxyCommands.status(options));

program
  .command('proxy cache clear')
  .description('清除代理缓存')
  .option('-c, --config <name>', '配置名称')
  .action((options) => proxyCommands.cacheClear(options));

program
  .command('proxy cache stats')
  .description('查看缓存统计')
  .option('-c, --config <name>', '配置名称')
  .action((options) => proxyCommands.cacheStats(options));

program
  .command('proxy mock enable')
  .description('启用 Mock 模式')
  .option('-c, --config <name>', '配置名称')
  .action((options) => proxyCommands.mockEnable(options));

program
  .command('proxy mock disable')
  .description('禁用 Mock 模式')
  .option('-c, --config <name>', '配置名称')
  .action((options) => proxyCommands.mockDisable(options));

program
  .command('proxy logs')
  .description('查看代理日志')
  .option('-c, --config <name>', '配置名称')
  .option('-l, --limit <number>', '显示条数', '100')
  .action((options) => proxyCommands.logs(options));

program.parse();
