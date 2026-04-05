// cli/src/index.mjs
import { Command } from 'commander';
import chalk from 'chalk';
import { ConfigCommands } from './commands/config.mjs';
import { WebCommands } from './commands/web.mjs';
import { ProtocolCommands } from './commands/protocol.mjs';
import { ProxyCommands } from './commands/proxy.mjs';
import { notifyCommand } from './commands/notify.mjs';
import { dialogueCommand } from './commands/dialogue.mjs';
import { initConfig } from './commands/init.mjs';
import { runMigrations } from './scripts/migrate-mysql.mjs';
import { PromptCommands } from './commands/prompt.mjs';
import { ExtensionsCommands } from './commands/extensions.mjs';
import { platform } from './platform/index.mjs';
import { logger } from './utils/logger.mjs';

const program = new Command();

program
  .name('gnc')
  .description('GNC - Claude Code 配置与服务管理工具')
  .version('1.0.0')
  .addHelpText('beforeAll', `
示例:
  gnc config list           列出所有配置
  gnc svc start             启动所有服务
  gnc svc start web -d      后台启动 Web
  gnc exec <config>         启动 Claude Code`);

const configCommands = new ConfigCommands();
const webCommands = new WebCommands();
const protocolCommands = new ProtocolCommands();
const proxyCommands = new ProxyCommands();
const promptCommands = new PromptCommands();
const extensionsCommands = new ExtensionsCommands();

// ============ 配置管理 ============

const configCmd = program
  .command('config')
  .description('配置管理');

configCmd
  .command('list')
  .alias('ls')
  .description('列出所有可用配置')
  .action(() => configCommands.list());

configCmd
  .command('select')
  .alias('i')
  .description('交互式选择配置')
  .action(() => configCommands.interactive());

configCmd
  .command('use <config>')
  .description('设置默认配置')
  .action((config) => configCommands.use(config));

configCmd
  .command('launch [config]')
  .description('启动 Claude Code（使用指定或默认配置）')
  .action(async (config) => {
    const name = config || await configCommands.getDefaultConfigName();
    await configCommands.launch(name, []);
  });

// ============ 服务管理 ============

const serviceCmd = program
  .command('service')
  .alias('svc')
  .description('服务管理（Web & 代理服务器）');

serviceCmd.command('start')
  .argument('[service]', '服务类型: web/proxy')
  .description('启动服务（不指定则启动全部）')
  .option('-p, --port <number>', '端口号')
  .option('-d, --daemon', '后台运行')
  .action(async (service, options) => {
    const services = service ? [service] : ['web', 'proxy'];
    for (const svc of services) {
      const port = options.port || (svc === 'proxy' ? '3000' : '3001');
      if (svc === 'web') {
        await webCommands.start({ ...options, port });
      } else if (svc === 'proxy') {
        await proxyCommands.start({ ...options, port });
      }
    }
  });

serviceCmd.command('stop')
  .argument('[service]', '服务类型: web/proxy')
  .description('停止服务（不指定则停止全部）')
  .option('-p, --port <number>', '端口号')
  .action(async (service, options) => {
    const services = service ? [service] : ['web', 'proxy'];
    for (const svc of services) {
      const port = options.port || (svc === 'proxy' ? '3000' : '3001');
      if (svc === 'web') {
        await webCommands.stop({ port });
      } else if (svc === 'proxy') {
        await proxyCommands.stop({ port });
      }
    }
  });

serviceCmd.command('restart')
  .argument('[service]', '服务类型: web/proxy')
  .description('重启服务（不指定则重启全部）')
  .option('-p, --port <number>', '端口号')
  .option('-d, --daemon', '后台运行')
  .action(async (service, options) => {
    const services = service ? [service] : ['web', 'proxy'];
    for (const svc of services) {
      const port = options.port || (svc === 'proxy' ? '3000' : '3001');
      if (svc === 'web') {
        await webCommands.stop({ port });
        await new Promise(r => setTimeout(r, 1000));
        await webCommands.start({ ...options, port });
      } else if (svc === 'proxy') {
        await proxyCommands.stop({ port });
        await new Promise(r => setTimeout(r, 1000));
        await proxyCommands.start({ ...options, port });
      }
    }
  });

serviceCmd.command('status')
  .argument('[service]', '服务类型: web/proxy')
  .description('查看服务状态（不指定则查看全部）')
  .option('-p, --port <number>', '端口号')
  .action(async (service, options) => {
    const services = service ? [service] : ['web', 'proxy'];
    console.log('\n' + '═'.repeat(50));
    console.log('  服务状态');
    console.log('═'.repeat(50) + '\n');
    for (const svc of services) {
      const port = options.port || (svc === 'proxy' ? '3000' : '3001');
      if (svc === 'web') {
        await webCommands.status({ port });
      } else if (svc === 'proxy') {
        await proxyCommands.status({ port });
      }
      console.log('');
    }
  });

serviceCmd.command('logs')
  .argument('<service>', '服务类型: web/proxy')
  .description('查看服务日志')
  .option('-p, --port <number>', '端口号')
  .option('-l, --lines <number>', '显示行数', '100')
  .option('-f, --follow', '跟踪日志')
  .action(async (service, options) => {
    const port = options.port || (service === 'proxy' ? '3000' : '3001');
    if (service === 'web') {
      await webCommands.logs({ ...options, port });
    } else if (service === 'proxy') {
      await proxyCommands.logs({ ...options, port, daemon: true });
    }
  });

// 缓存管理
serviceCmd.command('cache-clear')
  .argument('[service]', '服务类型: web/proxy（仅 proxy 有效）')
  .description('清除缓存')
  .option('-p, --port <number>', '端口号')
  .action(async (service, options) => {
    if (!service || service === 'proxy') {
      const port = options.port || '3000';
      await proxyCommands.cacheClear({ port });
    }
  });

serviceCmd.command('cache-stats')
  .argument('[service]', '服务类型: web/proxy（仅 proxy 有效）')
  .description('查看缓存统计')
  .option('-p, --port <number>', '端口号')
  .action(async (service, options) => {
    if (!service || service === 'proxy') {
      const port = options.port || '3000';
      await proxyCommands.cacheStats({ port });
    }
  });

// ============ 协议管理 ============

const protocolCmd = program
  .command('protocol')
  .alias('proto')
  .description('gnc:// 协议管理');

protocolCmd
  .command('register')
  .description('注册 gnc:// 协议')
  .action(async () => {
    if (!platform().supports('protocol')) {
      logger.error(`当前平台 (${platform().getName()}) 不支持协议注册`);
      process.exit(1);
    }
    await protocolCommands.register();
  });

protocolCmd
  .command('unregister')
  .description('注销 gnc:// 协议')
  .action(async () => {
    if (!platform().supports('protocol')) {
      logger.error(`当前平台 (${platform().getName()}) 不支持协议注册`);
      process.exit(1);
    }
    await protocolCommands.unregister();
  });

protocolCmd
  .command('status')
  .description('查看协议状态')
  .action(() => protocolCommands.status());

// ============ 系统管理 ============

const systemCmd = program
  .command('system')
  .description('系统管理');

systemCmd
  .command('init')
  .description('初始化配置')
  .action(async () => {
    await initConfig();
  });

systemCmd
  .command('migrate')
  .description('数据库迁移')
  .action(async () => {
    try {
      await runMigrations();
    } catch (error) {
      logger.error(`迁移失败: ${error.message}`);
      process.exit(1);
    }
  });

systemCmd
  .command('debug')
  .description('调试数据库连接')
  .action(async () => {
    try {
      const { getPool } = await import('../src/services/mysql-pool.mjs');
      const { closePool } = await import('../src/services/mysql-pool.mjs');

      const pool = await getPool();
      console.log('✓ 数据库连接成功');

      // 查看所有配置
      const [configs] = await pool.execute('SELECT name, display_name, default_model FROM configs LIMIT 10');
      console.log(`\n找到 ${configs.length} 个配置:`);

      if (configs.length === 0) {
        console.log('  (无配置)');
      } else {
        configs.forEach((cfg, i) => {
          console.log(`  ${i + 1}. ${cfg.display_name || cfg.name} (模型: ${cfg.default_model || '未设置'})`);
        });
      }

      // 查看默认配置表
      const [defaultConfig] = await pool.execute('SELECT * FROM default_config LIMIT 1');
      if (defaultConfig.length > 0) {
        console.log(`\n默认配置表记录: ${defaultConfig[0].config_name}`);
      } else {
        console.log('\n默认配置表: (空)');
      }

      // 通过 JOIN 查询默认配置
      const [defaultCfg] = await pool.execute(`
        SELECT c.name FROM configs c
        INNER JOIN default_config d ON c.name = d.config_name
        LIMIT 1
      `);

      if (defaultCfg.length > 0) {
        console.log(`\n默认配置: ${defaultCfg[0].name}`);
      } else {
        console.log('\n未设置默认配置');
        console.log('\n可用命令:');
        console.log('  gnc config list          - 查看所有配置');
        console.log('  gnc config use <名>      - 设置默认配置');
        console.log('\n或者直接启动:');
        console.log('  gnc exec <配置名>');
      }

      await closePool();
    } catch (error) {
      console.error('✗ 数据库连接失败:', error.message);
      console.log('\n请检查:');
      console.log('1. MySQL 服务是否启动');
      console.log('2. ~/.gnc/config.yaml 配置是否正确');
      console.log('3. 数据库表是否已创建 (运行: gnc system migrate)');
    }
  });

// ============ Hook 管理 ============

const hookCmd = program
  .command('hook')
  .description('Hook 管理（Git 钩子）');

hookCmd
  .command('notify')
  .description('发送系统通知（用于 Git 钩子）')
  .option('-t, --type <type>', '通知类型')
  .option('-m, --message <message>', '通知消息')
  .option('-w, --workspace <workspace>', '工作区')
  .action((options) => notifyCommand(options));

hookCmd
  .command('dialogue')
  .description('记录用户对话（用于 Git 钩子）')
  .action(() => dialogueCommand());

// ============ Prompt 模板管理 ============

const promptCmd = program
  .command('prompt')
  .alias('prompts')
  .description('Prompt 模板管理');

promptCmd
  .command('list')
  .alias('ls')
  .description('列出所有模板')
  .option('-c, --category <category>', '按分类过滤')
  .option('-f, --favorite', '只显示收藏')
  .option('-s, --search <keyword>', '搜索关键词')
  .action((options) => promptCommands.list(options));

promptCmd
  .command('show <idOrName>')
  .description('查看模板详情')
  .action((idOrName) => promptCommands.show(idOrName));

promptCmd
  .command('use <idOrName>')
  .description('交互式使用模板')
  .action((idOrName) => promptCommands.use(idOrName));

promptCmd
  .command('search <keyword>')
  .description('搜索模板')
  .action((keyword) => promptCommands.search(keyword));

promptCmd
  .command('favorite <idOrName>')
  .description('切换收藏状态')
  .action((idOrName) => promptCommands.favorite(idOrName));

promptCmd
  .command('delete <idOrName>')
  .description('删除模板')
  .action((idOrName) => promptCommands.delete(idOrName));

// ============ 整体状态 ============

program
  .command('status')
  .description('查看整体状态（服务、数据库、配置）')
  .action(async () => {
    console.log('\n' + '═'.repeat(55));
    console.log('  GNC 整体状态');
    console.log('═'.repeat(55) + '\n');

    // 数据库状态
    console.log('📦 数据库');
    console.log('─'.repeat(55));
    try {
      const { getPool } = await import('./services/mysql-pool.mjs');
      const pool = await getPool();

      // 配置数量
      const [configs] = await pool.execute('SELECT COUNT(*) as count FROM configs');
      const configCount = configs[0].count;

      // 默认配置
      const [defaultCfg] = await pool.execute(`
        SELECT c.name, c.display_name FROM configs c
        INNER JOIN default_config d ON c.name = d.config_name
        LIMIT 1
      `);

      const defaultName = defaultCfg.length > 0 ? (defaultCfg[0].display_name || defaultCfg[0].name) : '未设置';

      console.log(`   状态: ${chalk.green('● 连接正常')}`);
      console.log(`   配置数量: ${configCount}`);
      console.log(`   默认配置: ${defaultName}`);
    } catch (error) {
      console.log(`   状态: ${chalk.red('○ 连接失败')}`);
      console.log(`   错误: ${error.message}`);
    }
    console.log('');

    // Web 服务状态
    console.log('🌐 Web 服务 (端口 3001)');
    console.log('─'.repeat(55));
    try {
      const response = await fetch('http://localhost:3001/health', {
        signal: AbortSignal.timeout(500)
      });
      if (response.ok) {
        const health = await response.json();
        console.log(`   状态: ${chalk.green('● 运行中')}`);
        if (health.version) {
          console.log(`   版本: ${health.version}`);
        }
      } else {
        console.log(`   状态: ${chalk.yellow('○ 响应异常')}`);
      }
    } catch {
      console.log(`   状态: ${chalk.gray('○ 未运行')}`);
    }
    console.log('');

    // Proxy 服务状态
    console.log('🔧 代理服务 (端口 3000)');
    console.log('─'.repeat(55));
    try {
      const response = await fetch('http://localhost:3000/health', {
        signal: AbortSignal.timeout(500)
      });
      if (response.ok) {
        const health = await response.json();
        console.log(`   状态: ${chalk.green('● 运行中')}`);
        if (health.mode) {
          console.log(`   模式: ${health.mode}`);
        }
      } else {
        console.log(`   状态: ${chalk.yellow('○ 响应异常')}`);
      }
    } catch {
      console.log(`   状态: ${chalk.gray('○ 未运行')}`);
    }
    console.log('');

    // 协议状态
    console.log('🔗 gnc:// 协议');
    console.log('─'.repeat(55));
    const platformInstance = platform();
    const isRegistered = platformInstance.isProtocolRegistered();
    if (isRegistered) {
      console.log(`   状态: ${chalk.green('● 已注册')}`);
    } else {
      console.log(`   状态: ${chalk.gray('○ 未注册')}`);
      console.log(`   注册命令: gnc protocol register`);
    }
    console.log('');

    // 常用命令
    console.log('💡 常用命令');
    console.log('─'.repeat(55));
    console.log('   gnc config list           - 查看所有配置');
    console.log('   gnc svc start             - 启动所有服务');
    console.log('   gnc svc start web -d      - 后台启动 Web');
    console.log('   gnc exec                  - 启动 Claude Code');
    console.log('');

    console.log('═'.repeat(55) + '\n');
    process.exit(0);
  });

// ============ 执行命令（启动配置）============

program
  .command('exec [config]')
  .description('使用指定配置启动 Claude Code（不指定则使用默认配置）')
  .allowUnknownOption(true)
  .action(async (configName, options) => {
    // 没有传递配置名称时，使用默认配置
    if (!configName) {
      try {
        configName = await configCommands.getDefaultConfigName();
        if (!configName) {
          logger.error('未找到可用配置');
          console.log('');
          console.log('请先创建配置或选择一个：');
          console.log('  gnc config list      - 查看所有配置');
          console.log('  gnc config use <名> - 设置默认配置');
          console.log('  gnc config select    - 交互式选择配置');
          process.exit(1);
        }
      } catch (error) {
        logger.error('获取默认配置失败: ' + error.message);
        process.exit(1);
      }
    }
    const extraArgs = process.argv.slice(4);
    await configCommands.launch(configName, extraArgs);
  });

// ============ 扩展管理 ============

// gnc extensions (默认列出所有扩展)
program
  .command('extensions')
  .description('管理 Claude 扩展')
  .action(async () => {
    await extensionsCommands.list();
  });

// gnc extensions:list
program
  .command('extensions:list')
  .description('列出所有扩展')
  .option('--type <type>', '按类型筛选')
  .option('--tag <tag>', '按标签筛选')
  .option('--search <keyword>', '搜索关键词')
  .action(async (options) => {
    await extensionsCommands.list(options);
  });

// gnc extensions:show <name>
program
  .command('extensions:show <name>')
  .description('显示扩展详情')
  .action(async (name) => {
    await extensionsCommands.show(name);
  });

// gnc extensions create <name>
program
  .command('extensions:create <name>')
  .description('创建新扩展')
  .option('--type <type>', '扩展类型')
  .option('--from-template <template>', '从模板创建')
  .action(async (name, options) => {
    await extensionsCommands.create(name, options);
  });

// gnc extensions edit <name>
program
  .command('extensions:edit <name>')
  .description('编辑扩展')
  .action(async (name) => {
    await extensionsCommands.edit(name);
  });

// gnc extensions delete <name>
program
  .command('extensions:delete <name>')
  .description('删除扩展')
  .action(async (name) => {
    await extensionsCommands.delete(name);
  });

// gnc extensions install <name>
program
  .command('extensions:install <name>')
  .description('安装扩展到工作区')
  .option('--workspace <path>', '工作区路径')
  .action(async (name, options) => {
    await extensionsCommands.install(name, options);
  });

// gnc extensions uninstall <name>
program
  .command('extensions:uninstall <name>')
  .description('从工作区卸载扩展')
  .option('--workspace <path>', '工作区路径')
  .action(async (name, options) => {
    await extensionsCommands.uninstall(name, options);
  });

// gnc extensions list --workspace <path>
program
  .command('extensions:list-workspace')
  .description('列出工作区扩展')
  .option('--workspace <path>', '工作区路径')
  .action(async (options) => {
    await extensionsCommands.listWorkspace(options);
  });

// gnc extensions status --workspace <path>
program
  .command('extensions:status')
  .description('显示工作区扩展状态')
  .option('--workspace <path>', '工作区路径')
  .action(async (options) => {
    await extensionsCommands.status(options);
  });

// gnc extensions templates
program
  .command('extensions:templates')
  .description('列出扩展模板')
  .option('--type <type>', '按类型筛选')
  .action(async (options) => {
    await extensionsCommands.templatesList(options);
  });

// gnc extensions templates list
program
  .command('extensions:templates:list')
  .description('列出扩展模板')
  .option('--type <type>', '按类型筛选')
  .action(async (options) => {
    await extensionsCommands.templatesList(options);
  });

// ============ 自动补全 ============

program
  .command('completion')
  .description('生成 shell 自动补全脚本')
  .option('-s, --shell <shell>', 'Shell 类型 (bash/zsh/pwsh/fish)', 'bash')
  .option('--install', '自动安装到配置文件')
  .action(async (options) => {
    const { shell } = options;
    let script = '';
    let instructions = '';

    if (shell === 'bash' || shell === 'zsh') {
      script = `# gnc 自动补全脚本 for ${shell.toUpperCase()}
# 保存为 ~/.gnc/completion.${shell} 并在 ~/.${shell}rc 中添加: source ~/.gnc/completion.${shell}

_gnc_completion() {
  local cur prev words cword
  cur="\${COMP_WORDS[COMP_CWORD]}"
  prev="\${COMP_WORDS[COMP_CWORD-1]}"

  # 主命令
  if [[ \${cword} -eq 1 ]]; then
    COMPREPLY=($(compgen -W "config service protocol system hook prompt exec status completion help" -- "\$cur"))
    return
  fi

  # config 子命令
  if [[ "\$prev" == "config" ]]; then
    COMPREPLY=($(compgen -W "list ls select use launch" -- "\$cur"))
    return
  fi

  # service/svc 子命令
  if [[ "\$prev" == "service" || "\$prev" == "svc" ]]; then
    COMPREPLY=($(compgen -W "start stop restart status logs cache-clear cache-stats" -- "\$cur"))
    return
  fi

  # protocol 子命令
  if [[ "\$prev" == "protocol" || "\$prev" == "proto" ]]; then
    COMPREPLY=($(compgen -W "register unregister status" -- "\$cur"))
    return
  fi

  # system 子命令
  if [[ "\$prev" == "system" ]]; then
    COMPREPLY=($(compgen -W "init migrate debug" -- "\$cur"))
    return
  fi

  # hook 子命令
  if [[ "\$prev" == "hook" ]]; then
    COMPREPLY=($(compgen -W "notify dialogue" -- "\$cur"))
    return
  fi

  # prompt 子命令
  if [[ "\$prev" == "prompt" || "\$prev" == "prompts" ]]; then
    COMPREPLY=($(compgen -W "list ls show use search favorite delete" -- "\$cur"))
    return
  fi
}

complete -F _gnc_completion gnc
`;
      instructions = `
# 安装方法:
# 1. 创建目录: mkdir -p ~/.gnc
# 2. 保存脚本: gnc completion --shell ${shell} > ~/.gnc/completion.${shell}
# 3. 添加到 ~/.${shell}rc: echo 'source ~/.gnc/completion.${shell}' >> ~/.${shell}rc
# 4. 重新加载: source ~/.${shell}rc
`;
    } else if (shell === 'pwsh') {
      script = `# gnc 自动补全脚本 for PowerShell
# 将此内容添加到您的 PowerShell 配置文件 (\$PROFILE)

Register-ArgumentCompleter -Native -CommandName gnc -ScriptBlock {
  param(\$wordToComplete, \$commandAst, \$cursorPosition)

  \$commands = @('config', 'service', 'protocol', 'system', 'hook', 'prompt', 'exec', 'status', 'completion', 'help')

  \$subCommands = @{
    'config' = @('list', 'ls', 'select', 'use', 'launch')
    'service' = @('start', 'stop', 'restart', 'status', 'logs', 'cache-clear', 'cache-stats')
    'protocol' = @('register', 'unregister', 'status')
    'system' = @('init', 'migrate', 'debug')
    'hook' = @('notify', 'dialogue')
    'prompt' = @('list', 'ls', 'show', 'use', 'search', 'favorite', 'delete')
  }

  \$ast = \$commandAst.ToString().Split()
  if (\$ast.Length -gt 1) {
    \$cmd = \$ast[1]
    if (\$subCommands.ContainsKey(\$cmd)) {
      \$subCommands[\$cmd] | Where-Object { \$_ -like "\$wordToComplete*" }
    }
  } else {
    \$commands | Where-Object { \$_ -like "\$wordToComplete*" }
  }
}
`;
      instructions = `
# 安装方法:
# 1. 查看配置文件: echo \$PROFILE
# 2. 编辑配置文件: notepad \$PROFILE
# 3. 粘贴上面的脚本内容并保存
# 4. 重新启动 PowerShell 或运行: . \$PROFILE
`;
    } else if (shell === 'fish') {
      script = `# gnc 自动补全脚本 for Fish
# 保存为: ~/.config/fish/completions/gnc.fish

complete -c gnc -f

complete -c gnc -n __fish_use_subcommand -a config -d "配置管理"
complete -c gnc -n "__fish_seen_subcommand_from config" -a list ls -d "列出所有配置"
complete -c gnc -n "__fish_seen_subcommand_from config" -a select -d "交互式选择"
complete -c gnc -n "__fish_seen_subcommand_from config" -a use -d "设置默认配置"
complete -c gnc -n "__fish_seen_subcommand_from config" -a launch -d "启动配置"

complete -c gnc -n __fish_use_subcommand -a service -d "服务管理"
complete -c gnc -n "__fish_seen_subcommand_from service" -a start -d "启动服务"
complete -c gnc -n "__fish_seen_subcommand_from service" -a stop -d "停止服务"
complete -c gnc -n "__fish_seen_subcommand_from service" -a restart -d "重启服务"
complete -c gnc -n "__fish_seen_subcommand_from service" -a status -d "查看状态"
complete -c gnc -n "__fish_seen_subcommand_from service" -a logs -d "查看日志"

complete -c gnc -n __fish_use_subcommand -a protocol -d "协议管理"
complete -c gnc -n "__fish_seen_subcommand_from protocol" -a register -d "注册协议"
complete -c gnc -n "__fish_seen_subcommand_from protocol" -a unregister -d "注销协议"

complete -c gnc -n __fish_use_subcommand -a system -d "系统管理"
complete -c gnc -n "__fish_seen_subcommand_from system" -a init -d "初始化配置"
complete -c gnc -n "__fish_seen_subcommand_from system" -a migrate -d "数据库迁移"
complete -c gnc -n "__fish_seen_subcommand_from system" -a debug -d "调试数据库"

complete -c gnc -n __fish_use_subcommand -a prompt -d "Prompt 模板管理"
complete -c gnc -n "__fish_seen_subcommand_from prompt" -a list ls -d "列出所有模板"
complete -c gnc -n "__fish_seen_subcommand_from prompt" -a show -d "查看模板详情"
complete -c gnc -n "__fish_seen_subcommand_from prompt" -a use -d "使用模板"
complete -c gnc -n "__fish_seen_subcommand_from prompt" -a search -d "搜索模板"
complete -c gnc -n "__fish_seen_subcommand_from prompt" -a favorite -d "切换收藏"
complete -c gnc -n "__fish_seen_subcommand_from prompt" -a delete -d "删除模板"

complete -c gnc -n __fish_use_subcommand -a exec -d "启动 Claude Code"
complete -c gnc -n __fish_use_subcommand -a status -d "查看整体状态"
complete -c gnc -n __fish_use_subcommand -a completion -d "生成补全脚本"
`;
      instructions = `
# 安装方法:
# 1. 创建目录: mkdir -p ~/.config/fish/completions
# 2. 保存脚本: gnc completion --shell fish > ~/.config/fish/completions/gnc.fish
# 3. 重新启动 Fish
`;
    } else {
      console.log(`不支持的 shell: ${shell}`);
      console.log('支持的类型: bash, zsh, pwsh, fish');
      process.exit(1);
    }

    console.log(script);
    if (instructions) {
      console.log('\n' + '='.repeat(60));
      console.log('安装说明:');
      console.log('='.repeat(60) + instructions);
    }
    process.exit(0);
  });

program.parse();
