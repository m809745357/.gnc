const path = require('path');
const fs = require('fs-extra');
const db = require('../db/mysql');

function log(level, message, data = {}) {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] [${level}] ${message}`, data);
}

/**
 * 规范化扩展对象
 */
function normalizeExtension(ext) {
  if (!ext) return null;
  return {
    id: ext.id,
    name: ext.name,
    type: ext.type,
    description: ext.description,
    content: ext.content,
    tags: typeof ext.tags === 'string' ? JSON.parse(ext.tags) : (ext.tags || []),
    category: ext.category,
    version: ext.version,
    author: ext.author,
    createdAt: ext.created_at,
    updatedAt: ext.updated_at
  };
}

/**
 * 获取扩展列表
 * @param {object} options - 查询选项
 * @param {string} options.type - 按类型筛选
 * @param {string} options.tag - 按标签筛选
 * @param {string} options.search - 搜索关键词
 * @param {number} options.page - 页码
 * @param {number} options.pageSize - 每页大小
 * @returns {Promise<object>} 扩展列表
 */
async function getExtensions(options = {}) {
  const { type, tag, search, page = 1, pageSize = 20 } = options;

  let where = [];
  let params = [];

  if (type) {
    where.push('type = ?');
    params.push(type);
  }
  if (tag) {
    where.push('JSON_CONTAINS(tags, ?)');
    params.push(JSON.stringify(tag));
  }
  if (search) {
    where.push('(name LIKE ? OR description LIKE ?)');
    const term = `%${search}%`;
    params.push(term, term);
  }

  const whereClause = where.length > 0 ? 'WHERE ' + where.join(' AND ') : '';

  const total = await db.query(
    `SELECT COUNT(*) as count FROM extensions ${whereClause}`,
    params
  );

  const items = await db.query(
    `SELECT * FROM extensions ${whereClause} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
    [...params, parseInt(pageSize), (parseInt(page) - 1) * parseInt(pageSize)]
  );

  return {
    items: items.map(normalizeExtension),
    total: Number(total[0].count),
    page: parseInt(page),
    pageSize: parseInt(pageSize)
  };
}

/**
 * 获取单个扩展
 * @param {number} id - 扩展 ID
 * @returns {Promise<object|null>} 扩展对象或 null
 */
async function getExtension(id) {
  const rows = await db.query('SELECT * FROM extensions WHERE id = ?', [id]);
  return normalizeExtension(rows[0]);
}

/**
 * 创建扩展
 * @param {object} data - 扩展数据
 * @returns {Promise<object>} 创建结果
 */
async function createExtension(data) {
  const { name, type, description, content, tags, category, version, author } = data;

  if (!name || !type || !content) {
    return {
      success: false,
      error: 'Missing required fields: name, type, content'
    };
  }

  const validTypes = ['command', 'agent', 'skill', 'mcp'];
  if (!validTypes.includes(type)) {
    return {
      success: false,
      error: `Invalid type. Must be one of: ${validTypes.join(', ')}`
    };
  }

  try {
    const insertData = {
      name,
      type,
      description: description || null,
      content,
      tags: tags ? JSON.stringify(tags) : null,
      category: category || null,
      version: version || null,
      author: author || null
    };

    const id = await db.insert('extensions', insertData);
    const extension = await getExtension(id);

    return {
      success: true,
      data: extension
    };
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return {
        success: false,
        error: `Extension "${name}" of type "${type}" already exists`
      };
    }
    throw error;
  }
}

/**
 * 更新扩展
 * @param {number} id - 扩展 ID
 * @param {object} data - 更新数据
 * @returns {Promise<object>} 更新结果
 */
async function updateExtension(id, data) {
  const existing = await getExtension(id);
  if (!existing) {
    return {
      success: false,
      error: 'Extension not found'
    };
  }

  const updates = {};
  const allowedFields = ['description', 'content', 'tags', 'category', 'version', 'author'];

  for (const field of allowedFields) {
    if (data[field] !== undefined) {
      updates[field] = field === 'tags' && data[field] ? JSON.stringify(data[field]) : data[field];
    }
  }

  if (Object.keys(updates).length === 0) {
    return {
      success: false,
      error: 'No valid fields to update'
    };
  }

  await db.update('extensions', updates, { id });

  const extension = await getExtension(id);
  return {
    success: true,
    data: extension
  };
}

/**
 * 删除扩展
 * @param {number} id - 扩展 ID
 * @returns {Promise<object>} 删除结果
 */
async function deleteExtension(id) {
  const existing = await getExtension(id);
  if (!existing) {
    return {
      success: false,
      error: 'Extension not found'
    };
  }

  await db.query('DELETE FROM extensions WHERE id = ?', [id]);

  return {
    success: true
  };
}

/**
 * 规范化模板对象
 */
function normalizeTemplate(tmpl) {
  if (!tmpl) return null;
  return {
    id: tmpl.id,
    name: tmpl.name,
    type: tmpl.type,
    description: tmpl.description,
    content: tmpl.content,
    parameters: tmpl.parameters || {},
    createdAt: tmpl.created_at
  };
}

/**
 * 获取模板列表
 * @param {object} options - 查询选项
 * @param {string} options.type - 按类型筛选
 * @returns {Promise<object>} 模板列表
 */
async function getTemplates(options = {}) {
  const { type } = options;

  let where = [];
  let params = [];

  if (type) {
    where.push('type = ?');
    params.push(type);
  }

  const whereClause = where.length > 0 ? 'WHERE ' + where.join(' AND ') : '';

  const items = await db.query(
    `SELECT * FROM extension_templates ${whereClause} ORDER BY created_at DESC`,
    params
  );

  return {
    items: items.map(normalizeTemplate)
  };
}

/**
 * 渲染模板内容，替换变量
 * @param {string} content - 模板内容
 * @param {object} variables - 变量对象
 * @returns {string} 渲染后的内容
 */
function renderTemplate(content, variables = {}) {
  return content.replace(/\{\{(\w+)\}\}/g, (match, varName) => {
    return variables[varName] !== undefined ? variables[varName] : match;
  });
}

/**
 * 基于模板创建扩展
 * @param {number} templateId - 模板 ID
 * @param {object} options - 选项
 * @param {string} options.name - 扩展名称
 * @param {object} options.parameters - 模板参数
 * @returns {Promise<object>} 创建结果
 */
async function createFromTemplate(templateId, options) {
  const { name, parameters = {} } = options;

  if (!name) {
    return {
      success: false,
      error: 'Missing required field: name'
    };
  }

  const templates = await db.query('SELECT * FROM extension_templates WHERE id = ?', [templateId]);
  const template = normalizeTemplate(templates[0]);

  if (!template) {
    return {
      success: false,
      error: 'Template not found'
    };
  }

  const content = renderTemplate(template.content, parameters);

  return await createExtension({
    name,
    type: template.type,
    content,
    description: `Created from template: ${template.name}`
  });
}

/**
 * 获取扩展在项目中的目标路径
 * @param {string} workspacePath - 工作区路径
 * @param {object} extension - 扩展对象
 * @returns {object} 目标路径信息
 */
function getExtensionTargetPath(workspacePath, extension) {
  const claudeDir = path.join(workspacePath, '.claude');

  switch (extension.type) {
    case 'command':
      return {
        dir: claudeDir,
        file: path.join(claudeDir, 'commands', `${extension.name}.md`),
        type: 'file'
      };
    case 'skill':
      return {
        dir: claudeDir,
        file: path.join(claudeDir, 'skills', `${extension.name}.md`),
        type: 'file'
      };
    case 'agent':
      return {
        dir: path.join(claudeDir, 'agents', extension.name),
        file: path.join(claudeDir, 'agents', extension.name, 'skill.md'),
        type: 'directory'
      };
    case 'mcp':
      return {
        dir: claudeDir,
        file: path.join(claudeDir, 'mcp.json'),
        type: 'mcp'
      };
    default:
      throw new Error(`Unknown extension type: ${extension.type}`);
  }
}

/**
 * 安装扩展到工作区
 * @param {number} extensionId - 扩展 ID
 * @param {string} workspacePath - 工作区路径
 * @param {object} options - 选项
 * @param {boolean} options.force - 强制覆盖
 * @returns {Promise<object>} 安装结果
 */
async function installToWorkspace(extensionId, workspacePath, options = {}) {
  const { force = false } = options;

  // 验证工作区路径
  const workspaceExists = await fs.pathExists(workspacePath);
  if (!workspaceExists) {
    return {
      success: false,
      error: 'Workspace not found',
      code: 'WORKSPACE_NOT_FOUND',
      details: workspacePath
    };
  }

  // 获取扩展
  const extension = await getExtension(extensionId);
  if (!extension) {
    return {
      success: false,
      error: 'Extension not found',
      code: 'EXTENSION_NOT_FOUND'
    };
  }

  // 获取目标路径
  const target = getExtensionTargetPath(workspacePath, extension);

  // MCP 特殊处理
  if (extension.type === 'mcp') {
    return await installMcpExtension(extension, target, force);
  }

  // 检查文件是否已存在
  if (await fs.pathExists(target.file) && !force) {
    return {
      success: false,
      error: 'File already exists',
      code: 'FILE_EXISTS',
      details: target.file
    };
  }

  // 创建目录
  await fs.ensureDir(target.dir);

  // 写入文件
  await fs.writeFile(target.file, extension.content, 'utf-8');

  log('info', `Installed extension ${extension.name} to ${target.file}`);

  return {
    success: true,
    installedPath: target.file
  };
}

/**
 * 安装 MCP 扩展（合并 JSON）
 */
async function installMcpExtension(extension, target, force) {
  let mcpConfig = { mcpServers: {} };

  // 读取现有配置
  if (await fs.pathExists(target.file)) {
    try {
      const content = await fs.readFile(target.file, 'utf-8');
      mcpConfig = JSON.parse(content);
    } catch (error) {
      return {
        success: false,
        error: 'Invalid mcp.json format',
        code: 'INVALID_MCP_CONFIG'
      };
    }
  }

  // 解析扩展内容
  let serverConfig;
  try {
    serverConfig = JSON.parse(extension.content);
  } catch (error) {
    return {
      success: false,
      error: 'Invalid extension content format',
      code: 'INVALID_EXTENSION_CONTENT'
    };
  }

  // 检查服务器名称冲突
  if (mcpConfig.mcpServers[extension.name] && !force) {
    return {
      success: false,
      error: 'MCP server already exists',
      code: 'MCP_SERVER_EXISTS',
      details: extension.name
    };
  }

  // 合并配置
  mcpConfig.mcpServers[extension.name] = serverConfig;

  // 写入文件
  await fs.ensureDir(target.dir);
  await fs.writeFile(target.file, JSON.stringify(mcpConfig, null, 2), 'utf-8');

  log('info', `Installed MCP extension ${extension.name} to ${target.file}`);

  return {
    success: true,
    installedPath: target.file
  };
}

/**
 * 从工作区卸载扩展
 * @param {string} extensionName - 扩展名称
 * @param {string} extensionType - 扩展类型
 * @param {string} workspacePath - 工作区路径
 * @returns {Promise<object>} 卸载结果
 */
async function uninstallFromWorkspace(extensionName, extensionType, workspacePath) {
  // 验证工作区路径
  const workspaceExists = await fs.pathExists(workspacePath);
  if (!workspaceExists) {
    return {
      success: false,
      error: 'Workspace not found',
      code: 'WORKSPACE_NOT_FOUND',
      details: workspacePath
    };
  }

  const extension = { name: extensionName, type: extensionType };
  const target = getExtensionTargetPath(workspacePath, extension);

  // MCP 特殊处理
  if (extensionType === 'mcp') {
    return await uninstallMcpExtension(extensionName, target);
  }

  // 检查文件是否存在
  if (!await fs.pathExists(target.file)) {
    return {
      success: false,
      error: 'Extension file not found',
      code: 'FILE_NOT_FOUND',
      details: target.file
    };
  }

  // 删除文件
  await fs.remove(target.file);

  // 如果是 agent 类型，删除整个目录
  if (extensionType === 'agent') {
    const agentDir = path.dirname(target.file);
    await fs.remove(agentDir);
  }

  log('info', `Uninstalled extension ${extensionName} from ${target.file}`);

  return {
    success: true
  };
}

/**
 * 卸载 MCP 扩展
 */
async function uninstallMcpExtension(extensionName, target) {
  if (!await fs.pathExists(target.file)) {
    return {
      success: false,
      error: 'mcp.json not found',
      code: 'FILE_NOT_FOUND',
      details: target.file
    };
  }

  try {
    const content = await fs.readFile(target.file, 'utf-8');
    const mcpConfig = JSON.parse(content);

    if (!mcpConfig.mcpServers[extensionName]) {
      return {
        success: false,
        error: 'MCP server not found in config',
        code: 'MCP_SERVER_NOT_FOUND',
        details: extensionName
      };
    }

    delete mcpConfig.mcpServers[extensionName];

    // 如果没有服务器了，删除文件
    if (Object.keys(mcpConfig.mcpServers).length === 0) {
      await fs.remove(target.file);
    } else {
      await fs.writeFile(target.file, JSON.stringify(mcpConfig, null, 2), 'utf-8');
    }

    log('info', `Uninstalled MCP extension ${extensionName} from ${target.file}`);

    return {
      success: true
    };
  } catch (error) {
    return {
      success: false,
      error: 'Failed to parse mcp.json',
      code: 'INVALID_MCP_CONFIG'
    };
  }
}

/**
 * 获取工作区已安装的扩展
 * @param {string} workspacePath - 工作区路径
 * @returns {Promise<object>} 扩展列表
 */
async function getWorkspaceExtensions(workspacePath) {
  // 验证工作区路径
  const workspaceExists = await fs.pathExists(workspacePath);
  if (!workspaceExists) {
    return {
      success: false,
      error: 'Workspace not found',
      code: 'WORKSPACE_NOT_FOUND',
      details: workspacePath
    };
  }

  const claudeDir = path.join(workspacePath, '.claude');
  const result = {
    commands: [],
    agents: [],
    skills: [],
    mcp: []
  };

  // 读取 commands
  const commandsDir = path.join(claudeDir, 'commands');
  if (await fs.pathExists(commandsDir)) {
    const files = await fs.readdir(commandsDir);
    for (const file of files) {
      if (file.endsWith('.md')) {
        result.commands.push({
          name: file.replace('.md', ''),
          path: path.join(commandsDir, file)
        });
      }
    }
  }

  // 读取 skills
  const skillsDir = path.join(claudeDir, 'skills');
  if (await fs.pathExists(skillsDir)) {
    const files = await fs.readdir(skillsDir);
    for (const file of files) {
      if (file.endsWith('.md')) {
        result.skills.push({
          name: file.replace('.md', ''),
          path: path.join(skillsDir, file)
        });
      }
    }
  }

  // 读取 agents
  const agentsDir = path.join(claudeDir, 'agents');
  if (await fs.pathExists(agentsDir)) {
    const dirs = await fs.readdir(agentsDir);
    for (const dir of dirs) {
      const stat = await fs.stat(path.join(agentsDir, dir));
      if (stat.isDirectory()) {
        result.agents.push({
          name: dir,
          path: path.join(agentsDir, dir)
        });
      }
    }
  }

  // 读取 mcp
  const mcpFile = path.join(claudeDir, 'mcp.json');
  if (await fs.pathExists(mcpFile)) {
    try {
      const content = await fs.readFile(mcpFile, 'utf-8');
      const mcpConfig = JSON.parse(content);
      if (mcpConfig.mcpServers) {
        for (const [name, config] of Object.entries(mcpConfig.mcpServers)) {
          result.mcp.push({
            name,
            path: mcpFile
          });
        }
      }
    } catch (error) {
      // Invalid mcp.json, skip
    }
  }

  return {
    success: true,
    data: result
  };
}

module.exports = {
  normalizeExtension,
  getExtensions,
  getExtension,
  createExtension,
  updateExtension,
  deleteExtension,
  getTemplates,
  createFromTemplate,
  getExtensionTargetPath,
  installToWorkspace,
  uninstallFromWorkspace,
  getWorkspaceExtensions
};
