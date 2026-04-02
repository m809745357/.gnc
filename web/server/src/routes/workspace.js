const express = require('express');
const { randomUUID } = require('crypto');
const db = require('../db/mysql');

const router = express.Router();

// 允许的 shell 类型
const VALID_SHELLS = ['powershell', 'powershell-legacy', 'git-bash', 'cmd'];

// 路径规范化函数：统一分隔符、移除末尾斜杠、Trim
function normalizePath(filePath) {
  let normalized = filePath.replace(/\\/g, '/').trim();
  if (normalized.endsWith('/')) {
    normalized = normalized.slice(0, -1);
  }
  return normalized.toLowerCase();
}

// 验证路径格式
function isValidPathFormat(path) {
  const isAbsolutePath = /^[a-zA-Z]:[\\\/]/.test(path) || path.startsWith('/');
  const hasTraversal = path.includes('..');
  return isAbsolutePath && !hasTraversal;
}

// 验证 UUID 格式
function isValidUUID(id) {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return uuidRegex.test(id);
}

// GET /api/workspaces - 获取所有工作区
router.get('/workspaces', async (req, res) => {
  try {
    const workspaces = await db.query(`
      SELECT id, name, path, shell, description, config_name, is_active,
             created_at, updated_at
      FROM workspaces
      ORDER BY updated_at DESC
    `);

    const result = workspaces.map(w => ({
      id: w.id,
      name: w.name,
      path: w.path,
      shell: w.shell,
      description: w.description,
      configName: w.config_name,
      isActive: w.is_active === 1,
      createdAt: new Date(w.created_at * 1000).toISOString(),
      updatedAt: new Date(w.updated_at * 1000).toISOString()
    }));

    res.json(result);
  } catch (err) {
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: '无法读取工作区列表',
        details: { error: err.message }
      }
    });
  }
});

// POST /api/workspaces - 创建工作区
router.post('/workspaces', async (req, res) => {
  const { name, path: workspacePath, shell, description, configName } = req.body;

  // 校验必填字段
  if (!name || typeof name !== 'string' || name.trim().length === 0) {
    return res.status(400).json({
      error: {
        code: 'MISSING_NAME',
        message: '工作区名称不能为空'
      }
    });
  }

  if (!workspacePath || typeof workspacePath !== 'string' || workspacePath.trim().length === 0) {
    return res.status(400).json({
      error: {
        code: 'MISSING_PATH',
        message: '工作区路径不能为空'
      }
    });
  }

  // 校验路径格式
  if (!isValidPathFormat(workspacePath)) {
    return res.status(400).json({
      error: {
        code: 'INVALID_PATH_FORMAT',
        message: '路径格式不正确，必须是绝对路径且不能包含 ..',
        details: { field: 'path', value: workspacePath }
      }
    });
  }

  // 路径规范化
  let normalizedPath = workspacePath.replace(/\\/g, '/').trim();
  if (normalizedPath.endsWith('/')) {
    normalizedPath = normalizedPath.slice(0, -1);
  }
  const normalizedPathForCompare = normalizedPath.toLowerCase();

  // 检查路径是否已存在
  const existing = await db.query('SELECT id, path FROM workspaces');
  const hasDuplicate = existing.some(w => normalizePath(w.path) === normalizedPathForCompare);

  if (hasDuplicate) {
    return res.status(409).json({
      error: {
        code: 'DUPLICATE_PATH',
        message: '该路径已存在工作区',
        details: { field: 'path', value: workspacePath }
      }
    });
  }

  // 校验 shell 类型
  const shellType = shell || 'powershell';
  if (!VALID_SHELLS.includes(shellType)) {
    return res.status(400).json({
      error: {
        code: 'INVALID_SHELL',
        message: `无效的 shell 类型，允许的值：${VALID_SHELLS.join(', ')}`,
        details: { field: 'shell', value: shellType }
      }
    });
  }

  try {
    const id = randomUUID();
    const now = Math.floor(Date.now() / 1000);

    await db.execute(`
      INSERT INTO workspaces (id, name, path, shell, description, config_name, is_active, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      id,
      name.trim(),
      normalizedPath,
      shellType,
      description || null,
      configName || null,
      0,
      now,
      now
    ]);

    const workspace = {
      id,
      name: name.trim(),
      path: normalizedPath,
      shell: shellType,
      description: description || '',
      configName: configName || null,
      isActive: false,
      createdAt: new Date(now * 1000).toISOString(),
      updatedAt: new Date(now * 1000).toISOString()
    };

    res.status(201).json(workspace);
  } catch (err) {
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: '无法创建工作区',
        details: { error: err.message }
      }
    });
  }
});

// GET /api/workspaces/:id - 获取单个工作区
router.get('/workspaces/:id', async (req, res) => {
  const { id } = req.params;

  // 校验 ID 格式
  if (!isValidUUID(id)) {
    return res.status(400).json({
      error: {
        code: 'INVALID_ID',
        message: '无效的工作区 ID 格式'
      }
    });
  }

  try {
    const workspaces = await db.query(`
      SELECT id, name, path, shell, description, config_name, is_active,
             created_at, updated_at
      FROM workspaces
      WHERE id = ?
    `, [id]);

    if (workspaces.length === 0) {
      return res.status(404).json({
        error: {
          code: 'WORKSPACE_NOT_FOUND',
          message: '工作区不存在',
          details: { id }
        }
      });
    }

    const w = workspaces[0];
    const workspace = {
      id: w.id,
      name: w.name,
      path: w.path,
      shell: w.shell,
      description: w.description,
      configName: w.config_name,
      isActive: w.is_active === 1,
      createdAt: new Date(w.created_at * 1000).toISOString(),
      updatedAt: new Date(w.updated_at * 1000).toISOString()
    };

    res.json(workspace);
  } catch (err) {
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: '无法读取工作区',
        details: { error: err.message }
      }
    });
  }
});

// PUT /api/workspaces/:id - 更新工作区
router.put('/workspaces/:id', async (req, res) => {
  const { id } = req.params;
  const { name, path: workspacePath, shell, description, configName } = req.body;

  // 校验 ID 格式
  if (!isValidUUID(id)) {
    return res.status(400).json({
      error: {
        code: 'INVALID_ID',
        message: '无效的工作区 ID 格式'
      }
    });
  }

  // 检查工作区是否存在
  const existing = await db.query('SELECT id, path FROM workspaces WHERE id = ?', [id]);
  if (existing.length === 0) {
    return res.status(404).json({
      error: {
        code: 'WORKSPACE_NOT_FOUND',
        message: '工作区不存在',
        details: { id }
      }
    });
  }

  const updates = [];
  const params = [];

  if (name !== undefined) {
    if (!name || typeof name !== 'string' || name.trim().length === 0) {
      return res.status(400).json({
        error: { code: 'MISSING_NAME', message: '工作区名称不能为空' }
      });
    }
    updates.push('name = ?');
    params.push(name.trim());
  }

  if (workspacePath !== undefined) {
    if (!workspacePath || typeof workspacePath !== 'string' || workspacePath.trim().length === 0) {
      return res.status(400).json({
        error: { code: 'MISSING_PATH', message: '工作区路径不能为空' }
      });
    }

    if (!isValidPathFormat(workspacePath)) {
      return res.status(400).json({
        error: {
          code: 'INVALID_PATH_FORMAT',
          message: '路径格式不正确，必须是绝对路径且不能包含 ..'
        }
      });
    }

    let normalizedPath = workspacePath.replace(/\\/g, '/').trim();
    if (normalizedPath.endsWith('/')) {
      normalizedPath = normalizedPath.slice(0, -1);
    }
    const normalizedPathForCompare = normalizedPath.toLowerCase();

    // 检查路径是否与其他工作区重复
    const allWorkspaces = await db.query('SELECT id, path FROM workspaces WHERE id != ?', [id]);
    const hasDuplicate = allWorkspaces.some(w => normalizePath(w.path) === normalizedPathForCompare);

    if (hasDuplicate) {
      return res.status(409).json({
        error: {
          code: 'DUPLICATE_PATH',
          message: '该路径已存在于其他工作区'
        }
      });
    }

    updates.push('path = ?');
    params.push(normalizedPath);
  }

  if (shell !== undefined) {
    if (!VALID_SHELLS.includes(shell)) {
      return res.status(400).json({
        error: {
          code: 'INVALID_SHELL',
          message: `无效的 shell 类型，允许的值：${VALID_SHELLS.join(', ')}`
        }
      });
    }
    updates.push('shell = ?');
    params.push(shell);
  }

  if (description !== undefined) {
    updates.push('description = ?');
    params.push(description || null);
  }

  if (configName !== undefined) {
    updates.push('config_name = ?');
    params.push(configName || null);
  }

  if (updates.length === 0) {
    return res.status(400).json({
      error: {
        code: 'NO_UPDATES',
        message: '没有提供任何更新字段'
      }
    });
  }

  updates.push('updated_at = strftime(\'%s\', \'now\')');
  params.push(id);

  try {
    await db.execute(`UPDATE workspaces SET ${updates.join(', ')} WHERE id = ?`, params);

    // 获取更新后的工作区
    const updated = await db.query(`
      SELECT id, name, path, shell, description, config_name, is_active,
             created_at, updated_at
      FROM workspaces WHERE id = ?
    `, [id]);

    const w = updated[0];
    const workspace = {
      id: w.id,
      name: w.name,
      path: w.path,
      shell: w.shell,
      description: w.description,
      configName: w.config_name,
      isActive: w.is_active === 1,
      createdAt: new Date(w.created_at * 1000).toISOString(),
      updatedAt: new Date(w.updated_at * 1000).toISOString()
    };

    res.json(workspace);
  } catch (err) {
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: '无法更新工作区',
        details: { error: err.message }
      }
    });
  }
});

// DELETE /api/workspaces/:id - 删除工作区
router.delete('/workspaces/:id', async (req, res) => {
  const { id } = req.params;

  // 校验 ID 格式
  if (!isValidUUID(id)) {
    return res.status(400).json({
      error: {
        code: 'INVALID_ID',
        message: '无效的工作区 ID 格式'
      }
    });
  }

  // 检查工作区是否存在
  const existing = await db.query('SELECT id FROM workspaces WHERE id = ?', [id]);
  if (existing.length === 0) {
    return res.status(404).json({
      error: {
        code: 'WORKSPACE_NOT_FOUND',
        message: '工作区不存在',
        details: { id }
      }
    });
  }

  try {
    await db.execute('DELETE FROM workspaces WHERE id = ?', [id]);
    res.status(204).send();
  } catch (err) {
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: '无法删除工作区',
        details: { error: err.message }
      }
    });
  }
});

// GET /api/protocol-registered - 检测协议是否已注册
router.get('/protocol-registered', async (req, res) => {
  try {
    const { exec } = require('child_process');
    const { promisify } = require('util');
    const execPromise = promisify(exec);

    // 检查用户级别注册表键是否存在
    const command = 'reg query "HKCU\\Software\\Classes\\gnc" /ve 2>nul';
    await execPromise(command);
    res.json({ registered: true });
  } catch {
    res.json({ registered: false });
  }
});

module.exports = router;
