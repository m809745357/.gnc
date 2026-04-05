// cli/src/commands/prompt.mjs
import chalk from 'chalk';
import * as p from '@clack/prompts';
import { getPool, closePool } from '../services/mysql-pool.mjs';
import { logger } from '../utils/logger.mjs';

/**
 * 渲染模板内容，替换变量
 */
function renderTemplate(content, variables = {}) {
  return content.replace(/\{\{(\w+)\}\}/g, (match, varName) => {
    return variables[varName] !== undefined ? variables[varName] : match;
  });
}

/**
 * 标准化模板对象（解析 JSON 字段）
 */
function normalizeTemplate(row) {
  return {
    ...row,
    variables: typeof row.variables === 'string' ? JSON.parse(row.variables) : (row.variables || []),
    tags: typeof row.tags === 'string' ? JSON.parse(row.tags) : (row.tags || []),
    is_favorite: !!row.is_favorite,
    usage_count: Number(row.usage_count || 0)
  };
}

export class PromptCommands {
  /**
   * 列出所有模板
   */
  async list(options = {}) {
    const { category, favorite, search } = options;

    try {
      const pool = await getPool();
      let where = [];
      let params = [];

      if (category) {
        where.push('category = ?');
        params.push(category);
      }
      if (favorite) {
        where.push('is_favorite = 1');
      }
      if (search) {
        where.push('(name LIKE ? OR description LIKE ? OR content LIKE ?)');
        const term = `%${search}%`;
        params.push(term, term, term);
      }

      const whereClause = where.length > 0 ? 'WHERE ' + where.join(' AND ') : '';
      const query = `
        SELECT * FROM prompt_templates
        ${whereClause}
        ORDER BY is_favorite DESC, sort_order ASC, updated_at DESC
      `;

      const [rows] = await pool.execute(query, params);
      await closePool();

      console.log(chalk.yellow.bold('\n[Prompt 模板列表]\n'));

      if (rows.length === 0) {
        console.log(chalk.gray('   (没有找到模板)'));
        process.exit(0);
      }

      for (const row of rows) {
        const tmpl = normalizeTemplate(row);
        const favorite = tmpl.is_favorite ? chalk.yellow('★ ') : chalk.gray('  ');
        const categoryTag = chalk.cyan(`[${tmpl.category}]`);
        const usage = chalk.gray(`(使用 ${tmpl.usage_count} 次)`);
        const tags = tmpl.tags?.length > 0
          ? chalk.gray(` #${tmpl.tags.join(' #')}`)
          : '';

        console.log(`   ${favorite}${chalk.white.bold(tmpl.name)} ${categoryTag} ${usage}`);
        if (tmpl.description) {
          console.log(`     ${chalk.gray(tmpl.description)}`);
        }
        if (tmpl.variables?.length > 0) {
          const vars = tmpl.variables.map(v => `{{${v.name}}}`).join(', ');
          console.log(`     ${chalk.cyan(`变量: ${vars}`)}`);
        }
        if (tags) {
          console.log(`     ${tags}`);
        }
        console.log('');
      }

      process.exit(0);
    } catch (error) {
      logger.error(`获取模板列表失败: ${error.message}`);
      process.exit(1);
    }
  }

  /**
   * 查看模板详情
   */
  async show(idOrName) {
    try {
      const pool = await getPool();

      // 尝试按 ID 或 name 查询
      const query = `SELECT * FROM prompt_templates WHERE id = ? OR name = ? LIMIT 1`;
      const [rows] = await pool.execute(query, [idOrName, idOrName]);

      await closePool();

      if (rows.length === 0) {
        logger.error(`模板不存在: ${idOrName}`);
        process.exit(1);
      }

      const tmpl = normalizeTemplate(rows[0]);

      console.log(chalk.yellow.bold('\n[Prompt 模板详情]\n'));
      console.log(`   ${chalk.white.bold('名称:')} ${chalk.cyan(tmpl.name)}`);
      console.log(`   ${chalk.white.bold('ID:')} ${chalk.gray(tmpl.id)}`);
      console.log(`   ${chalk.white.bold('分类:')} ${chalk.cyan(tmpl.category)}`);
      console.log(`   ${chalk.white.bold('收藏:')} ${tmpl.is_favorite ? chalk.yellow('★') : chalk.gray('☆')}`);
      console.log(`   ${chalk.white.bold('使用次数:')} ${chalk.gray(tmpl.usage_count)}`);

      if (tmpl.description) {
        console.log(`   ${chalk.white.bold('描述:')} ${chalk.gray(tmpl.description)}`);
      }

      if (tmpl.tags?.length > 0) {
        console.log(`   ${chalk.white.bold('标签:')} ${chalk.gray('#' + tmpl.tags.join(' #'))}`);
      }

      console.log(`\n   ${chalk.white.bold('内容:')}`);
      console.log(chalk.gray('   ' + '─'.repeat(60)));
      console.log(tmpl.content.split('\n').map(line => '   ' + line).join('\n'));
      console.log(chalk.gray('   ' + '─'.repeat(60)));

      if (tmpl.variables?.length > 0) {
        console.log(`\n   ${chalk.white.bold('变量:')}`);
        for (const v of tmpl.variables) {
          const required = v.required ? chalk.red('*') : '';
          const label = v.label || v.name;
          console.log(`     ${chalk.cyan(`{{${v.name}}}`)} ${chalk.gray(`(${v.type})`)} ${required} ${chalk.gray(label)}`);
        }
      }

      console.log('');
      process.exit(0);
    } catch (error) {
      logger.error(`获取模板详情失败: ${error.message}`);
      process.exit(1);
    }
  }

  /**
   * 交互式使用模板
   */
  async use(idOrName) {
    try {
      const pool = await getPool();

      const query = `SELECT * FROM prompt_templates WHERE id = ? OR name = ? LIMIT 1`;
      const [rows] = await pool.execute(query, [idOrName, idOrName]);

      if (rows.length === 0) {
        await closePool();
        logger.error(`模板不存在: ${idOrName}`);
        process.exit(1);
      }

      const tmpl = normalizeTemplate(rows[0]);

      p.intro(`使用模板: ${chalk.cyan(tmpl.name)}`);

      if (tmpl.description) {
        p.note(tmpl.description, '描述');
      }

      const variables = {};
      if (tmpl.variables?.length > 0) {
        for (const v of tmpl.variables) {
          const label = v.label || v.name;
          const required = v.required ? ' *' : '';

          let value;
          if (v.type === 'select' && v.options?.length > 0) {
            value = await p.select({
              message: `${label}${required}`,
              options: v.options.map(opt => ({ value: opt, label: opt }))
            });
          } else {
            value = await p.text({
              message: `${label}${required}`,
              placeholder: v.default || '',
              validate: v.required ? (val) => {
                if (!val || val.trim() === '') return '此字段为必填项';
              } : undefined
            });
          }

          if (p.isCancel(value)) {
            await closePool();
            p.cancel('操作已取消');
            process.exit(0);
          }

          variables[v.name] = value;
        }
      }

      const rendered = renderTemplate(tmpl.content, variables);

      console.log('');
      console.log(chalk.yellow.bold('═'.repeat(60)));
      console.log(chalk.white.bold('渲染结果:'));
      console.log(chalk.yellow.bold('═'.repeat(60)));
      console.log('');
      console.log(chalk.white(rendered));
      console.log('');

      const copy = await p.confirm({
        message: '复制到剪贴板？',
        initialValue: true
      });

      if (!p.isCancel(copy) && copy) {
        process.stdout.write('\x1b]52;c;' + Buffer.from(rendered).toString('base64') + '\x07');
        p.log.success('已复制到剪贴板');
      }

      // 更新使用次数
      await pool.execute(
        'UPDATE prompt_templates SET usage_count = usage_count + 1 WHERE id = ?',
        [tmpl.id]
      );

      await closePool();
      p.outro('完成！');
      process.exit(0);
    } catch (error) {
      logger.error(`使用模板失败: ${error.message}`);
      process.exit(1);
    }
  }

  /**
   * 搜索模板
   */
  async search(keyword) {
    if (!keyword) {
      logger.error('请提供搜索关键词');
      process.exit(1);
    }

    await this.list({ search: keyword });
  }

  /**
   * 切换收藏
   */
  async favorite(idOrName) {
    try {
      const pool = await getPool();

      const query = `SELECT * FROM prompt_templates WHERE id = ? OR name = ? LIMIT 1`;
      const [rows] = await pool.execute(query, [idOrName, idOrName]);

      if (rows.length === 0) {
        await closePool();
        logger.error(`模板不存在: ${idOrName}`);
        process.exit(1);
      }

      const tmpl = normalizeTemplate(rows[0]);
      const newValue = tmpl.is_favorite ? 0 : 1;

      await pool.execute(
        'UPDATE prompt_templates SET is_favorite = ? WHERE id = ?',
        [newValue, tmpl.id]
      );

      await closePool();

      const action = newValue ? '收藏' : '取消收藏';
      logger.success(`${action}成功: ${tmpl.name}`);
      process.exit(0);
    } catch (error) {
      logger.error(`操作失败: ${error.message}`);
      process.exit(1);
    }
  }

  /**
   * 删除模板
   */
  async delete(idOrName) {
    try {
      const pool = await getPool();

      const query = `SELECT * FROM prompt_templates WHERE id = ? OR name = ? LIMIT 1`;
      const [rows] = await pool.execute(query, [idOrName, idOrName]);

      if (rows.length === 0) {
        await closePool();
        logger.error(`模板不存在: ${idOrName}`);
        process.exit(1);
      }

      const tmpl = normalizeTemplate(rows[0]);

      const confirm = await p.confirm({
        message: `确定要删除模板 "${tmpl.name}" 吗？`,
        initialValue: false
      });

      if (p.isCancel(confirm) || !confirm) {
        await closePool();
        p.cancel('操作已取消');
        process.exit(0);
      }

      await pool.execute('DELETE FROM prompt_templates WHERE id = ?', [tmpl.id]);
      await closePool();

      logger.success(`已删除模板: ${tmpl.name}`);
      process.exit(0);
    } catch (error) {
      logger.error(`删除失败: ${error.message}`);
      process.exit(1);
    }
  }
}