const express = require('express');
const fs = require('fs').promises;
const path = require('path');
const { getConfigTemplate } = require('../utils/template');

const router = express.Router();

const CONFIGS_DIR = path.join(process.env.HOME || process.env.USERPROFILE, '.gnc/configs');
const DEFAULT_FILE = path.join(process.env.HOME || process.env.USERPROFILE, '.gnc/default');

// 读取当前默认配置
async function getDefaultConfigName() {
  try {
    const content = await fs.readFile(DEFAULT_FILE, 'utf8');
    return content.trim();
  } catch {
    return null;
  }
}

// GET /api/configs - 获取所有配置列表
router.get('/configs', async (req, res) => {
  try {
    const files = await fs.readdir(CONFIGS_DIR);
    const jsonFiles = files.filter(f => f.endsWith('.json') && f !== 'notifications.json');

    const defaultName = await getDefaultConfigName();

    const configs = await Promise.all(
      jsonFiles.map(async (file) => {
        const name = path.basename(file, '.json');
        const filePath = path.join(CONFIGS_DIR, file);

        try {
          const content = JSON.parse(await fs.readFile(filePath, 'utf8'));
          return {
            name,
            model: content.model || 'unknown',
            isDefault: name === defaultName
          };
        } catch {
          return {
            name,
            model: 'error',
            isDefault: name === defaultName
          };
        }
      })
    );

    res.json(configs);
  } catch (err) {
    res.status(500).json({
      error: '无法读取配置列表',
      code: 'READ_CONFIGS_ERROR'
    });
  }
});

// GET /api/configs/:name - 获取单个配置详情
router.get('/configs/:name', async (req, res) => {
  const { name } = req.params;

  // 校验配置名称，防止路径遍历
  if (!/^[a-zA-Z0-9_-]+$/.test(name)) {
    return res.status(400).json({
      error: '配置名称格式不正确',
      code: 'INVALID_CONFIG_NAME'
    });
  }

  const filePath = path.join(CONFIGS_DIR, `${name}.json`);

  try {
    const content = await fs.readFile(filePath, 'utf8');
    const config = JSON.parse(content);
    res.json(config);
  } catch (err) {
    if (err.code === 'ENOENT') {
      res.status(404).json({
        error: '配置不存在',
        code: 'CONFIG_NOT_FOUND',
        details: { name }
      });
    } else {
      res.status(500).json({
        error: '无法读取配置文件',
        code: 'READ_CONFIG_ERROR'
      });
    }
  }
});

// POST /api/configs - 创建新配置
router.post('/configs', async (req, res) => {
  const { name, content } = req.body;

  // 校验名称
  if (!name || typeof name !== 'string') {
    return res.status(400).json({
      error: '配置名称不能为空',
      code: 'MISSING_CONFIG_NAME'
    });
  }

  if (!/^[a-zA-Z0-9_-]+$/.test(name)) {
    return res.status(400).json({
      error: '配置名称格式不正确，仅允许字母、数字、- 和 _',
      code: 'INVALID_CONFIG_NAME'
    });
  }

  if (name.length < 1 || name.length > 50) {
    return res.status(400).json({
      error: '配置名称长度必须在 1-50 字符之间',
      code: 'INVALID_CONFIG_NAME_LENGTH'
    });
  }

  const filePath = path.join(CONFIGS_DIR, `${name}.json`);

  // 检查是否已存在
  try {
    await fs.access(filePath);
    return res.status(409).json({
      error: '配置名称已存在',
      code: 'CONFIG_EXISTS',
      details: { name }
    });
  } catch {
    // 文件不存在，继续创建
  }

  // 使用提供的内容或模板
  const configContent = content || getConfigTemplate();

  try {
    await fs.writeFile(filePath, JSON.stringify(configContent, null, 2), 'utf8');
    res.status(201).json({ name, content: configContent });
  } catch (err) {
    res.status(500).json({
      error: '无法创建配置文件',
      code: 'CREATE_CONFIG_ERROR'
    });
  }
});

// PUT /api/configs/:name - 更新配置内容
router.put('/configs/:name', async (req, res) => {
  const { name } = req.params;
  const content = req.body;

  // 校验名称
  if (!/^[a-zA-Z0-9_-]+$/.test(name)) {
    return res.status(400).json({
      error: '配置名称格式不正确',
      code: 'INVALID_CONFIG_NAME'
    });
  }

  // 校验内容：拒绝 null、数组、非对象，以及空对象
  if (content === null || !content || typeof content !== 'object' ||
      Array.isArray(content) || Object.keys(content).length === 0) {
    return res.status(400).json({
      error: '配置内容不能为空',
      code: 'MISSING_CONFIG_CONTENT'
    });
  }

  const filePath = path.join(CONFIGS_DIR, `${name}.json`);

  // 检查配置是否存在
  try {
    await fs.access(filePath);
  } catch {
    return res.status(404).json({
      error: '配置不存在',
      code: 'CONFIG_NOT_FOUND',
      details: { name }
    });
  }

  try {
    await fs.writeFile(filePath, JSON.stringify(content, null, 2), 'utf8');
    res.json(content);
  } catch (err) {
    res.status(500).json({
      error: '无法更新配置文件',
      code: 'UPDATE_CONFIG_ERROR'
    });
  }
});

// DELETE /api/configs/:name - 删除配置
router.delete('/configs/:name', async (req, res) => {
  const { name } = req.params;

  // 校验名称
  if (!/^[a-zA-Z0-9_-]+$/.test(name)) {
    return res.status(400).json({
      error: '配置名称格式不正确',
      code: 'INVALID_CONFIG_NAME'
    });
  }

  const filePath = path.join(CONFIGS_DIR, `${name}.json`);

  // 检查配置是否存在
  try {
    await fs.access(filePath);
  } catch {
    return res.status(404).json({
      error: '配置不存在',
      code: 'CONFIG_NOT_FOUND',
      details: { name }
    });
  }

  try {
    await fs.unlink(filePath);
    res.status(204).send();
  } catch (err) {
    res.status(500).json({
      error: '无法删除配置文件',
      code: 'DELETE_CONFIG_ERROR'
    });
  }
});

// GET /api/default - 获取当前默认配置
router.get('/default', async (req, res) => {
  const defaultName = await getDefaultConfigName();
  res.json({ name: defaultName || '' });
});

// PUT /api/default - 设置默认配置
router.put('/default', async (req, res) => {
  const { name } = req.body;

  // 校验名称
  if (!name || typeof name !== 'string') {
    return res.status(400).json({
      error: '配置名称不能为空',
      code: 'MISSING_CONFIG_NAME'
    });
  }

  // 校验名称格式
  if (!/^[a-zA-Z0-9_-]+$/.test(name)) {
    return res.status(400).json({
      error: '配置名称格式不正确',
      code: 'INVALID_CONFIG_NAME'
    });
  }

  // 检查配置是否存在
  const filePath = path.join(CONFIGS_DIR, `${name}.json`);
  try {
    await fs.access(filePath);
  } catch {
    return res.status(404).json({
      error: '配置不存在',
      code: 'CONFIG_NOT_FOUND',
      details: { name }
    });
  }

  try {
    await fs.writeFile(DEFAULT_FILE, name.trim(), 'utf8');
    res.json({ name: name.trim() });
  } catch (err) {
    res.status(500).json({
      error: '无法设置默认配置',
      code: 'SET_DEFAULT_ERROR'
    });
  }
});

module.exports = router;