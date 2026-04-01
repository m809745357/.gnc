// web/server/src/routes/workspace.js
const express = require('express');
const fs = require('fs').promises;
const path = require('path');
const crypto = require('crypto');
const { exec } = require('child_process');
const { promisify } = require('util');

const router = express.Router();

const WORKSPACES_DIR = process.env.HOME
  ? `${process.env.HOME}/.gnc/workspaces`
  : `${process.env.USERPROFILE}/.gnc/workspaces`;

const execPromise = promisify(exec);

// 允许的 shell 类型
const VALID_SHELLS = ['powershell', 'powershell-legacy', 'git-bash', 'cmd'];

// 读取 JSON 文件并处理可能的 BOM
async function readJSON(filePath) {
  const content = await fs.readFile(filePath, 'utf8');
  // UTF-8 BOM 是 \uFEFF
  const bomlessContent = content.replace(/^\uFEFF/, '');
  return JSON.parse(bomlessContent);
}

// 路径规范化函数：统一分隔符、移除末尾斜杠、Trim
function normalizePath(filePath) {
  let normalized = filePath.replace(/\\/g, '/').trim();
  if (normalized.endsWith('/')) {
    normalized = normalized.slice(0, -1);
  }
  return normalized.toLowerCase();
}

// 检查路径重复
async function checkDuplicatePath(normalizedPath, excludeId = null) {
  const files = await fs.readdir(WORKSPACES_DIR);
  for (const file of files) {
    if (file.endsWith('.json') && file !== `${excludeId}.json`) {
      try {
        const content = await readJSON(path.join(WORKSPACES_DIR, file));
        if (normalizePath(content.path) === normalizedPath) {
          return true;
        }
      } catch {}
    }
  }
  return false;
}

// 验证路径格式
function isValidPathFormat(path) {
  // 检查是否是绝对路径（Windows 或 Unix 风格）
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
    // 确保目录存在
    await fs.mkdir(WORKSPACES_DIR, { recursive: true });

    const files = await fs.readdir(WORKSPACES_DIR);
    const jsonFiles = files.filter(f => f.endsWith('.json'));

    const workspaces = await Promise.all(
      jsonFiles.map(async (file) => {
        const filePath = path.join(WORKSPACES_DIR, file);
        try {
          const content = await readJSON(filePath);
          return content;
        } catch (error) {
          console.error(`Failed to read workspace file ${file}:`, error);
          return null;
        }
      })
    );

    // 过滤掉解析失败的文件
    const validWorkspaces = workspaces.filter(w => w !== null);

    res.json(validWorkspaces);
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
  const { name, path: workspacePath, shell, description } = req.body;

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

  // 路径规范化：统一分隔符、移除末尾斜杠、Trim
  let normalizedPathForStorage = workspacePath.replace(/\\/g, '/').trim();
  if (normalizedPathForStorage.endsWith('/')) {
    normalizedPathForStorage = normalizedPathForStorage.slice(0, -1);
  }
  // 用于比较的规范化路径（小写，Windows 路径不区分大小写）
  const normalizedPathForCompare = normalizedPathForStorage.toLowerCase();

  // 校验路径是否存在（使用原始路径格式）
  try {
    await fs.access(workspacePath.replace(/\//g, '\\')); // Windows 路径检查
  } catch {
    return res.status(400).json({
      error: {
        code: 'INVALID_PATH',
        message: '路径不存在或无法访问',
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

  // 确保目录存在
  await fs.mkdir(WORKSPACES_DIR, { recursive: true });

  // 检查路径重复（使用规范化路径比较）
  if (await checkDuplicatePath(normalizedPathForCompare)) {
    return res.status(409).json({
      error: {
        code: 'DUPLICATE_PATH',
        message: '该路径已存在工作区',
        details: { field: 'path', value: workspacePath }
      }
    });
  }

  // 生成 UUID
  const id = crypto.randomUUID();

  // 生成工作区对象
  const now = new Date().toISOString();
  const workspace = {
    id,
    name: name.trim(),
    path: normalizedPathForStorage, // 存储保留原始大小写的规范化路径
    shell: shellType,
    description: description || '',
    createdAt: now,
    updatedAt: now
  };

  // 写入文件
  const filePath = path.join(WORKSPACES_DIR, `${id}.json`);
  await fs.writeFile(filePath, JSON.stringify(workspace, null, 2), 'utf8');

  res.status(201).json(workspace);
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

  const filePath = path.join(WORKSPACES_DIR, `${id}.json`);

  try {
    await fs.access(filePath);
    const content = await readJSON(filePath);
    res.json(content);
  } catch (err) {
    if (err.code === 'ENOENT') {
      res.status(404).json({
        error: {
          code: 'WORKSPACE_NOT_FOUND',
          message: '工作区不存在',
          details: { id }
        }
      });
    } else {
      res.status(500).json({
        error: {
          code: 'INTERNAL_ERROR',
          message: '无法读取工作区',
          details: { error: err.message }
        }
      });
    }
  }
});

// PUT /api/workspaces/:id - 更新工作区
router.put('/workspaces/:id', async (req, res) => {
  const { id } = req.params;
  const { name, path: workspacePath, shell, description } = req.body;

  // 校验 ID 格式
  if (!isValidUUID(id)) {
    return res.status(400).json({
      error: {
        code: 'INVALID_ID',
        message: '无效的工作区 ID 格式'
      }
    });
  }

  const filePath = path.join(WORKSPACES_DIR, `${id}.json`);

  // 检查工作区是否存在
  try {
    await fs.access(filePath);
  } catch {
    return res.status(404).json({
      error: {
        code: 'WORKSPACE_NOT_FOUND',
        message: '工作区不存在',
        details: { id }
      }
    });
  }

  // 读取现有工作区
  const existingWorkspace = await readJSON(filePath);

  // 准备更新数据
  const updates = {};

  if (name !== undefined) {
    if (!name || typeof name !== 'string' || name.trim().length === 0) {
      return res.status(400).json({
        error: { code: 'MISSING_NAME', message: '工作区名称不能为空' }
      });
    }
    updates.name = name.trim();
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

    // 路径规范化：统一分隔符、移除末尾斜杠、Trim
    let normalizedPathForStorage = workspacePath.replace(/\\/g, '/').trim();
    if (normalizedPathForStorage.endsWith('/')) {
      normalizedPathForStorage = normalizedPathForStorage.slice(0, -1);
    }
    const normalizedPathForCompare = normalizedPathForStorage.toLowerCase();

    // 校验路径是否存在
    try {
      await fs.access(workspacePath.replace(/\//g, '\\'));
    } catch {
      return res.status(400).json({
        error: { code: 'INVALID_PATH', message: '路径不存在或无法访问' }
      });
    }

    // 检查路径重复（排除自己，使用规范化路径比较）
    if (await checkDuplicatePath(normalizedPathForCompare, id)) {
      return res.status(409).json({
        error: {
          code: 'DUPLICATE_PATH',
          message: '该路径已存在于其他工作区'
        }
      });
    }

    updates.path = normalizedPathForStorage;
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
    updates.shell = shell;
  }

  if (description !== undefined) {
    updates.description = description || '';
  }

  // 合并更新
  const updatedWorkspace = {
    ...existingWorkspace,
    ...updates,
    updatedAt: new Date().toISOString()
  };

  // 写入文件
  await fs.writeFile(filePath, JSON.stringify(updatedWorkspace, null, 2), 'utf8');

  res.json(updatedWorkspace);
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

  const filePath = path.join(WORKSPACES_DIR, `${id}.json`);

  // 检查工作区是否存在
  try {
    await fs.access(filePath);
  } catch {
    return res.status(404).json({
      error: {
        code: 'WORKSPACE_NOT_FOUND',
        message: '工作区不存在',
        details: { id }
      }
    });
  }

  // 删除文件
  try {
    await fs.unlink(filePath);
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
    // 检查用户级别注册表键是否存在
    const command = 'reg query "HKCU\\Software\\Classes\\gnc" /ve 2>nul';
    await execPromise(command);
    res.json({ registered: true });
  } catch {
    res.json({ registered: false });
  }
});

module.exports = router;