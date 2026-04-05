// cli/src/commands/extensions.mjs
import chalk from 'chalk';
import * as p from '@clack/prompts';
import { logger } from '../utils/logger.mjs';

export class ExtensionsCommands {
  constructor() {
    this.apiBase = 'http://localhost:3000/api';
  }

  /**
   * 列出所有扩展
   */
  async list(options = {}) {
    const { type, tag, search } = options;

    try {
      const queryParams = new URLSearchParams();
      if (type) queryParams.append('type', type);
      if (tag) queryParams.append('tag', tag);
      if (search) queryParams.append('search', search);

      const response = await fetch(`${this.apiBase}/extensions?${queryParams}`);
      const result = await response.json();

      if (!result.items || result.items.length === 0) {
        console.log(chalk.gray('   (没有找到扩展)'));
        process.exit(0);
      }

      console.log(chalk.yellow.bold('\n[扩展列表]\n'));

      for (const ext of result.items) {
        const tags = ext.tags && ext.tags.length > 0
          ? chalk.gray(` (${ext.tags.join(', ')})`)
          : '';
        console.log(`   ${chalk.green(ext.name)} - ${ext.description || '无描述'}${tags}`);
      }
      console.log('');
    } catch (error) {
      logger.error('获取扩展列表失败:', error.message);
      process.exit(1);
    }
  }

  /**
   * 显示扩展详情
   */
  async show(name) {
    try {
      const response = await fetch(`${this.apiBase}/extensions`);
      const result = await response.json();

      const ext = result.items.find(e => e.name === name);
      if (!ext) {
        console.log(chalk.red(`未找到扩展: ${name}`));
        process.exit(1);
      }

      console.log(chalk.yellow.bold(`\n[扩展详情: ${ext.name}]\n`));
      console.log(`   类型: ${chalk.cyan(ext.type)}`);
      console.log(`   描述: ${ext.description || '无'}`);
      console.log(`   分类: ${ext.category || '无'}`);
      console.log(`   版本: ${ext.version || '无'}`);
      console.log(`   作者: ${ext.author || '无'}`);
      if (ext.tags && ext.tags.length > 0) {
        console.log(`   标签: ${ext.tags.join(', ')}`);
      }
      console.log('');
    } catch (error) {
      logger.error('获取扩展详情失败:', error.message);
      process.exit(1);
    }
  }

  /**
   * 创建新扩展
   */
  async create(name, options = {}) {
    const { type, fromTemplate } = options;

    try {
      let data;

      if (fromTemplate) {
        // 从模板创建
        const templatesResp = await fetch(`${this.apiBase}/templates?type=${type}`);
        const templates = await templatesResp.json();

        p.intro('创建扩展');
        const selectedTemplate = await p.select({
          message: '选择模板',
          options: templates.items.map(t => ({ value: t.id, label: t.name }))
        });

        if (p.isCancel(selectedTemplate)) process.exit(0);

        const parameters = {};
        // TODO: 收集模板参数

        const resp = await fetch(`${this.apiBase}/extensions/from-template`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ templateId: selectedTemplate, name, parameters })
        });
        data = await resp.json();
      } else {
        // 交互式创建
        p.intro('创建扩展');

        const extType = type || await p.select({
          message: '选择类型',
          options: [
            { value: 'command', label: '命令' },
            { value: 'agent', label: '代理' },
            { value: 'skill', label: '技能' },
            { value: 'mcp', label: 'MCP' }
          ]
        });

        if (p.isCancel(extType)) process.exit(0);

        const description = await p.text({ message: '描述:' });
        if (p.isCancel(description)) process.exit(0);

        const content = await p.text({ message: '内容:' });
        if (p.isCancel(content)) process.exit(0);

        const resp = await fetch(`${this.apiBase}/extensions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, type: extType, description, content })
        });
        data = await resp.json();
      }

      if (data.success) {
        console.log(chalk.green(`\n✓ 扩展 "${name}" 创建成功！\n`));
      } else {
        console.log(chalk.red(`\n✗ 创建失败: ${data.error}\n`));
        process.exit(1);
      }
    } catch (error) {
      logger.error('创建扩展失败:', error.message);
      process.exit(1);
    }
  }

  /**
   * 编辑扩展
   */
  async edit(name) {
    try {
      const response = await fetch(`${this.apiBase}/extensions`);
      const result = await response.json();

      const ext = result.items.find(e => e.name === name);
      if (!ext) {
        console.log(chalk.red(`未找到扩展: ${name}`));
        process.exit(1);
      }

      // 使用外部编辑器编辑
      const tmpFile = require('os').tmpdir() + `/${name}.md`;
      require('fs').writeFileSync(tmpFile, ext.content);

      const { spawn } = require('child_process');
      const editor = process.env.EDITOR || 'code';

      await new Promise((resolve, reject) => {
        const proc = spawn(editor, [tmpFile], { stdio: 'inherit' });
        proc.on('exit', resolve);
        proc.on('error', reject);
      });

      const newContent = require('fs').readFileSync(tmpFile, 'utf-8');
      require('fs').unlinkSync(tmpFile);

      const updateResp = await fetch(`${this.apiBase}/extensions/${ext.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: newContent })
      });
      const data = await updateResp.json();

      if (data.success) {
        console.log(chalk.green(`\n✓ 扩展 "${name}" 更新成功！\n`));
      } else {
        console.log(chalk.red(`\n✗ 更新失败: ${data.error}\n`));
        process.exit(1);
      }
    } catch (error) {
      logger.error('编辑扩展失败:', error.message);
      process.exit(1);
    }
  }

  /**
   * 删除扩展
   */
  async delete(name) {
    try {
      const response = await fetch(`${this.apiBase}/extensions`);
      const result = await response.json();

      const ext = result.items.find(e => e.name === name);
      if (!ext) {
        console.log(chalk.red(`未找到扩展: ${name}`));
        process.exit(1);
      }

      const confirm = await p.confirm({
        message: `确定要删除扩展 "${name}" 吗？`
      });

      if (p.isCancel(confirm) || !confirm) {
        console.log(chalk.gray('已取消'));
        process.exit(0);
      }

      const deleteResp = await fetch(`${this.apiBase}/extensions/${ext.id}`, {
        method: 'DELETE'
      });
      const data = await deleteResp.json();

      if (data.success) {
        console.log(chalk.green(`\n✓ 扩展 "${name}" 已删除\n`));
      } else {
        console.log(chalk.red(`\n✗ 删除失败: ${data.error}\n`));
        process.exit(1);
      }
    } catch (error) {
      logger.error('删除扩展失败:', error.message);
      process.exit(1);
    }
  }

  /**
   * 安装扩展到工作区
   */
  async install(name, options = {}) {
    const { workspace } = options;

    if (!workspace) {
      console.log(chalk.red('错误: 请使用 --workspace 指定工作区路径'));
      process.exit(1);
    }

    try {
      const response = await fetch(`${this.apiBase}/extensions`);
      const result = await response.json();

      const ext = result.items.find(e => e.name === name);
      if (!ext) {
        console.log(chalk.red(`未找到扩展: ${name}`));
        process.exit(1);
      }

      const installResp = await fetch(`${this.apiBase}/extensions/${ext.id}/install`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspacePath: workspace })
      });
      const data = await installResp.json();

      if (data.success) {
        console.log(chalk.green(`\n✓ 扩展 "${name}" 已安装到 ${workspace}\n`));
      } else {
        console.log(chalk.red(`\n✗ 安装失败: ${data.error || data.code}\n`));
        process.exit(1);
      }
    } catch (error) {
      logger.error('安装扩展失败:', error.message);
      process.exit(1);
    }
  }

  /**
   * 从工作区卸载扩展
   */
  async uninstall(name, options = {}) {
    const { workspace } = options;

    if (!workspace) {
      console.log(chalk.red('错误: 请使用 --workspace 指定工作区路径'));
      process.exit(1);
    }

    try {
      // 需要知道扩展的类型，先从工作区获取
      const wsResp = await fetch(`${this.apiBase}/workspaces/extensions?workspacePath=${encodeURIComponent(workspace)}`);
      const wsResult = await wsResp.json();

      let extType = null;
      for (const type of ['commands', 'agents', 'skills', 'mcp']) {
        const found = wsResult.data[type].find(e => e.name === name);
        if (found) {
          extType = type.slice(0, -1); // remove 's'
          break;
        }
      }

      if (!extType) {
        console.log(chalk.red(`工作区中未找到扩展: ${name}`));
        process.exit(1);
      }

      const uninstallResp = await fetch(`${this.apiBase}/workspaces/extensions`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ extensionName: name, extensionType: extType, workspacePath: workspace })
      });
      const data = await uninstallResp.json();

      if (data.success) {
        console.log(chalk.green(`\n✓ 扩展 "${name}" 已从 ${workspace} 卸载\n`));
      } else {
        console.log(chalk.red(`\n✗ 卸载失败: ${data.error || data.code}\n`));
        process.exit(1);
      }
    } catch (error) {
      logger.error('卸载扩展失败:', error.message);
      process.exit(1);
    }
  }

  /**
   * 列出工作区扩展
   */
  async listWorkspace(options = {}) {
    const { workspace } = options;

    if (!workspace) {
      console.log(chalk.red('错误: 请使用 --workspace 指定工作区路径'));
      process.exit(1);
    }

    try {
      const response = await fetch(`${this.apiBase}/workspaces/extensions?workspacePath=${encodeURIComponent(workspace)}`);
      const result = await response.json();

      if (!result.success) {
        console.log(chalk.red(`错误: ${result.error}`));
        process.exit(1);
      }

      console.log(chalk.yellow.bold(`\n[工作区扩展: ${workspace}]\n`));

      const { commands, agents, skills, mcp } = result.data;

      if (commands.length > 0) {
        console.log(chalk.cyan('命令:'));
        commands.forEach(c => console.log(`   - ${c.name}`));
      }
      if (agents.length > 0) {
        console.log(chalk.cyan('代理:'));
        agents.forEach(a => console.log(`   - ${a.name}`));
      }
      if (skills.length > 0) {
        console.log(chalk.cyan('技能:'));
        skills.forEach(s => console.log(`   - ${s.name}`));
      }
      if (mcp.length > 0) {
        console.log(chalk.cyan('MCP:'));
        mcp.forEach(m => console.log(`   - ${m.name}`));
      }

      if (commands.length + agents.length + skills.length + mcp.length === 0) {
        console.log(chalk.gray('   (没有安装任何扩展)'));
      }
      console.log('');
    } catch (error) {
      logger.error('获取工作区扩展失败:', error.message);
      process.exit(1);
    }
  }

  /**
   * 显示工作区状态
   */
  async status(options = {}) {
    const { workspace } = options;

    if (!workspace) {
      console.log(chalk.red('错误: 请使用 --workspace 指定工作区路径'));
      process.exit(1);
    }

    // 同 listWorkspace，但显示更详细的统计信息
    await this.listWorkspace({ workspace });
  }

  /**
   * 列出模板
   */
  async templatesList(options = {}) {
    const { type } = options;

    try {
      const queryParams = type ? `?type=${type}` : '';
      const response = await fetch(`${this.apiBase}/templates${queryParams}`);
      const result = await response.json();

      if (!result.items || result.items.length === 0) {
        console.log(chalk.gray('   (没有找到模板)'));
        process.exit(0);
      }

      console.log(chalk.yellow.bold('\n[扩展模板]\n'));

      for (const tmpl of result.items) {
        console.log(`   ${chalk.green(tmpl.name)} - ${tmpl.description || '无描述'} (${tmpl.type})`);
      }
      console.log('');
    } catch (error) {
      logger.error('获取模板列表失败:', error.message);
      process.exit(1);
    }
  }
}
