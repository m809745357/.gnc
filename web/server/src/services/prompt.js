const db = require('../db/mysql');

function log(level, message, data = {}) {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] [${level}] ${message}`, data);
}

/**
 * 渲染模板内容，替换变量
 */
function renderTemplate(content, variables = {}) {
  return content.replace(/\{\{(\w+)\}\}/g, (match, varName) => {
    return variables[varName] !== undefined ? variables[varName] : match;
  });
}

/**
 * 从内容中提取变量名
 */
function extractVariables(content) {
  const regex = /\{\{(\w+)\}\}/g;
  const vars = new Set();
  let match;
  while ((match = regex.exec(content)) !== null) {
    vars.add(match[1]);
  }
  return [...vars];
}

/**
 * 获取模板列表
 */
async function listTemplates(options = {}) {
  const { category, workspace_id, favorite, search, page = 1, pageSize = 20 } = options;

  let where = [];
  let params = [];

  if (category) {
    where.push('category = ?');
    params.push(category);
  }
  if (workspace_id) {
    where.push('(workspace_id = ? OR workspace_id IS NULL)');
    params.push(workspace_id);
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

  const total = await db.query(
    `SELECT COUNT(*) as count FROM prompt_templates ${whereClause}`,
    params
  );

  const items = await db.query(
    `SELECT * FROM prompt_templates ${whereClause} ORDER BY is_favorite DESC, sort_order ASC, updated_at DESC LIMIT ? OFFSET ?`,
    [...params, parseInt(pageSize), (parseInt(page) - 1) * parseInt(pageSize)]
  );

  return {
    items: items.map(normalizeTemplate),
    total: Number(total[0].count),
    page: parseInt(page),
    pageSize: parseInt(pageSize)
  };
}

/**
 * 获取单个模板
 */
async function getTemplate(id) {
  const rows = await db.query('SELECT * FROM prompt_templates WHERE id = ?', [id]);
  if (rows.length === 0) return null;
  return normalizeTemplate(rows[0]);
}

/**
 * 创建模板
 */
async function createTemplate(data) {
  const { name, description, category, content, variables, tags, workspace_id } = data;

  if (!name || !content) {
    return { success: false, error: 'name and content are required' };
  }

  // 自动提取变量（如果未手动指定）
  const extractedVars = extractVariables(content);
  let finalVars = variables || [];
  if (extractedVars.length > 0 && finalVars.length === 0) {
    finalVars = extractedVars.map(v => ({
      name: v,
      type: 'text',
      required: true,
      label: v
    }));
  }

  const result = await db.execute(
    `INSERT INTO prompt_templates (name, description, category, content, variables, tags, workspace_id)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      name,
      description || null,
      category || 'custom',
      content,
      finalVars.length > 0 ? JSON.stringify(finalVars) : null,
      tags ? JSON.stringify(tags) : null,
      workspace_id || null
    ]
  );

  log('INFO', 'Template created', { id: result.insertId, name });
  return { success: true, id: result.insertId };
}

/**
 * 更新模板
 */
async function updateTemplate(id, data) {
  const fields = [];
  const params = [];

  const allowedFields = ['name', 'description', 'category', 'content', 'variables', 'tags', 'workspace_id', 'sort_order'];
  for (const field of allowedFields) {
    if (data[field] !== undefined) {
      fields.push(`${field} = ?`);
      if (['variables', 'tags'].includes(field)) {
        params.push(data[field] ? JSON.stringify(data[field]) : null);
      } else {
        params.push(data[field]);
      }
    }
  }

  if (fields.length === 0) {
    return { success: false, error: 'No fields to update' };
  }

  params.push(id);
  await db.execute(
    `UPDATE prompt_templates SET ${fields.join(', ')} WHERE id = ?`,
    params
  );

  log('INFO', 'Template updated', { id });
  return { success: true };
}

/**
 * 删除模板
 */
async function deleteTemplate(id) {
  const result = await db.execute('DELETE FROM prompt_templates WHERE id = ?', [id]);
  if (result.affectedRows === 0) {
    return { success: false, error: 'Template not found' };
  }
  log('INFO', 'Template deleted', { id });
  return { success: true };
}

/**
 * 使用模板（渲染 + 计数）
 */
async function useTemplate(id, variables = {}) {
  const template = await getTemplate(id);
  if (!template) {
    return { success: false, error: 'Template not found' };
  }

  const rendered = renderTemplate(template.content, variables);

  await db.execute(
    'UPDATE prompt_templates SET usage_count = usage_count + 1 WHERE id = ?',
    [id]
  );

  return {
    success: true,
    rendered,
    template_name: template.name
  };
}

/**
 * 切换收藏状态
 */
async function toggleFavorite(id) {
  const template = await getTemplate(id);
  if (!template) {
    return { success: false, error: 'Template not found' };
  }

  const newValue = template.is_favorite ? 0 : 1;
  await db.execute('UPDATE prompt_templates SET is_favorite = ? WHERE id = ?', [newValue, id]);

  return { success: true, is_favorite: !!newValue };
}

/**
 * 获取分类统计
 */
async function getCategories() {
  const rows = await db.query(
    'SELECT category, COUNT(*) as count FROM prompt_templates GROUP BY category ORDER BY count DESC'
  );
  return rows.map(r => ({
    category: r.category,
    count: Number(r.count)
  }));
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

module.exports = {
  listTemplates,
  getTemplate,
  createTemplate,
  updateTemplate,
  deleteTemplate,
  useTemplate,
  toggleFavorite,
  getCategories,
  renderTemplate,
  extractVariables
};
