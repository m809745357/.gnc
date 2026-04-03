const express = require('express');
const { randomUUID } = require('crypto');
const db = require('../db/mysql');

const router = express.Router();

// GET /api/configs - 获取所有配置列表
router.get('/configs', async (req, res) => {
  try {
    const defaultResult = await db.query(`
      SELECT config_name FROM default_config WHERE id = 1
    `);
    const defaultName = defaultResult.length > 0 ? defaultResult[0].config_name : null;

    const configs = await db.query(`
      SELECT id, name, display_name, website, default_model, created_at, updated_at
      FROM configs
      ORDER BY updated_at DESC
    `);

    const result = configs.map(c => ({
      name: c.name,
      model: c.default_model || 'unknown',
      isDefault: c.name === defaultName
    }));

    res.json(result);
  } catch (err) {
    res.status(500).json({
      error: '无法读取配置列表',
      code: 'READ_CONFIGS_ERROR',
      details: { error: err.message }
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

  try {
    const configs = await db.query('SELECT * FROM configs WHERE name = ?', [name]);

    if (configs.length === 0) {
      return res.status(404).json({
        error: '配置不存在',
        code: 'CONFIG_NOT_FOUND',
        details: { name }
      });
    }

    // 将数据库格式转换为API格式
    const config = configs[0];
    const result = {
      name: config.name,
      displayName: config.display_name,
      website: config.website,
      authToken: config.auth_token,
      baseUrl: config.base_url,
      models: {
        haiku: config.haiku_model,
        opus: config.opus_model,
        sonnet: config.sonnet_model,
        reasoning: config.reasoning_model,
        default: config.default_model
      }
    };

    res.json(result);
  } catch (err) {
    res.status(500).json({
      error: '无法读取配置',
      code: 'READ_CONFIG_ERROR',
      details: { error: err.message }
    });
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

  try {
    // 检查是否已存在
    const existing = await db.query('SELECT name FROM configs WHERE name = ?', [name]);
    if (existing.length > 0) {
      return res.status(409).json({
        error: '配置名称已存在',
        code: 'CONFIG_EXISTS',
        details: { name }
      });
    }

    // 使用提供的内容或默认值
    const id = randomUUID();
    const now = Math.floor(Date.now() / 1000);

    let configContent;
    if (content && content.models) {
      configContent = content;
    } else {
      configContent = {
        displayName: name,
        website: null,
        authToken: '',
        baseUrl: '',
        models: {
          haiku: null,
          opus: null,
          sonnet: null,
          reasoning: null,
          default: 'default-model'
        }
      };
    }

    await db.execute(`
      INSERT INTO configs (
        id, name, display_name, website, auth_token, base_url,
        haiku_model, opus_model, sonnet_model, reasoning_model, default_model,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, FROM_UNIXTIME(?), FROM_UNIXTIME(?))
    `, [
      id,
      name,
      configContent.displayName || name,
      configContent.website || null,
      configContent.authToken || '',
      configContent.baseUrl || '',
      configContent.models?.haiku || null,
      configContent.models?.opus || null,
      configContent.models?.sonnet || null,
      configContent.models?.reasoning || null,
      configContent.models?.default || 'default-model',
      now,
      now
    ]);

    res.status(201).json({ name, content: configContent });
  } catch (err) {
    res.status(500).json({
      error: '无法创建配置',
      code: 'CREATE_CONFIG_ERROR',
      details: { error: err.message }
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

  try {
    // 检查配置是否存在
    const existing = await db.query('SELECT name FROM configs WHERE name = ?', [name]);
    if (existing.length === 0) {
      return res.status(404).json({
        error: '配置不存在',
        code: 'CONFIG_NOT_FOUND',
        details: { name }
      });
    }

    // 更新配置
    await db.execute(`
      UPDATE configs SET
        display_name = ?,
        website = ?,
        auth_token = ?,
        base_url = ?,
        haiku_model = ?,
        opus_model = ?,
        sonnet_model = ?,
        reasoning_model = ?,
        default_model = ?,
        updated_at = NOW()
      WHERE name = ?
    `, [
      content.displayName || name,
      content.website || null,
      content.authToken || '',
      content.baseUrl || '',
      content.models?.haiku || null,
      content.models?.opus || null,
      content.models?.sonnet || null,
      content.models?.reasoning || null,
      content.models?.default || 'default-model',
      name
    ]);

    res.json(content);
  } catch (err) {
    res.status(500).json({
      error: '无法更新配置',
      code: 'UPDATE_CONFIG_ERROR',
      details: { error: err.message }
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

  try {
    // 检查配置是否存在
    const existing = await db.query('SELECT name FROM configs WHERE name = ?', [name]);
    if (existing.length === 0) {
      return res.status(404).json({
        error: '配置不存在',
        code: 'CONFIG_NOT_FOUND',
        details: { name }
      });
    }

    // 删除配置
    await db.execute('DELETE FROM configs WHERE name = ?', [name]);

    res.status(204).send();
  } catch (err) {
    res.status(500).json({
      error: '无法删除配置',
      code: 'DELETE_CONFIG_ERROR',
      details: { error: err.message }
    });
  }
});

// GET /api/default - 获取当前默认配置
router.get('/default', async (req, res) => {
  try {
    const result = await db.query(`
      SELECT config_name FROM default_config WHERE id = 1
    `);
    const name = result.length > 0 ? result[0].config_name : '';
    res.json({ name });
  } catch (err) {
    res.status(500).json({
      error: '无法获取默认配置',
      code: 'GET_DEFAULT_ERROR',
      details: { error: err.message }
    });
  }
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

  try {
    // 检查配置是否存在
    const existing = await db.query('SELECT name FROM configs WHERE name = ?', [name]);
    if (existing.length === 0) {
      return res.status(404).json({
        error: '配置不存在',
        code: 'CONFIG_NOT_FOUND',
        details: { name }
      });
    }

    // 设置默认配置
    await db.execute(`
      INSERT INTO default_config (id, config_name, updated_at)
      VALUES (1, ?, NOW())
      ON DUPLICATE KEY UPDATE config_name = VALUES(config_name), updated_at = VALUES(updated_at)
    `, [name.trim()]);

    res.json({ name: name.trim() });
  } catch (err) {
    res.status(500).json({
      error: '无法设置默认配置',
      code: 'SET_DEFAULT_ERROR',
      details: { error: err.message }
    });
  }
});

module.exports = router;
