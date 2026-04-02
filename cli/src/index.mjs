#!/usr/bin/env node
// cli/src/index.mjs
import { Command } from 'commander';
import { ConfigCommands } from './commands/config.mjs';
import { WebCommands } from './commands/web.mjs';
import { platform } from './platform/index.mjs';
import { logger } from './utils/logger.mjs';

const program = new Command();

program
  .name('gnc')
  .description('GNC 配置管理工具')
  .version('1.0.0');

const configCommands = new ConfigCommands();
const webCommands = new WebCommands();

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

program.parse();
