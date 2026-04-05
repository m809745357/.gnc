const express = require('express');
const ExtensionService = require('../services/extensions');

const router = express.Router();

// GET /api/extensions - 获取扩展列表
router.get('/extensions', async (req, res) => {
  try {
    const result = await ExtensionService.getExtensions(req.query);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message, code: 'INTERNAL_ERROR' });
  }
});

// GET /api/extensions/:id - 获取单个扩展
router.get('/extensions/:id', async (req, res) => {
  try {
    const extension = await ExtensionService.getExtension(req.params.id);
    if (!extension) {
      return res.status(404).json({
        error: 'Extension not found',
        code: 'EXTENSION_NOT_FOUND',
        details: req.params.id
      });
    }
    res.json(extension);
  } catch (error) {
    res.status(500).json({ error: error.message, code: 'INTERNAL_ERROR' });
  }
});

// POST /api/extensions - 创建扩展
router.post('/extensions', async (req, res) => {
  try {
    const result = await ExtensionService.createExtension(req.body);
    if (result.success) {
      res.status(201).json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    res.status(500).json({ error: error.message, code: 'INTERNAL_ERROR' });
  }
});

// PUT /api/extensions/:id - 更新扩展
router.put('/extensions/:id', async (req, res) => {
  try {
    const result = await ExtensionService.updateExtension(req.params.id, req.body);
    if (result.success) {
      res.json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    res.status(500).json({ error: error.message, code: 'INTERNAL_ERROR' });
  }
});

// DELETE /api/extensions/:id - 删除扩展
router.delete('/extensions/:id', async (req, res) => {
  try {
    const result = await ExtensionService.deleteExtension(req.params.id);
    if (result.success) {
      res.json(result);
    } else {
      res.status(404).json(result);
    }
  } catch (error) {
    res.status(500).json({ error: error.message, code: 'INTERNAL_ERROR' });
  }
});

// POST /api/extensions/:id/install - 安装扩展到工作区
router.post('/extensions/:id/install', async (req, res) => {
  try {
    const { workspacePath, force } = req.body;
    if (!workspacePath) {
      return res.status(400).json({
        error: 'Missing required field: workspacePath',
        code: 'MISSING_REQUIRED_FIELD'
      });
    }
    const result = await ExtensionService.installToWorkspace(req.params.id, workspacePath, { force });
    if (result.success) {
      res.json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    res.status(500).json({ error: error.message, code: 'INTERNAL_ERROR' });
  }
});

// DELETE /api/workspaces/extensions - 从工作区卸载扩展
router.delete('/workspaces/extensions', async (req, res) => {
  try {
    const { workspacePath, extensionName, extensionType } = req.body;
    if (!workspacePath || !extensionName || !extensionType) {
      return res.status(400).json({
        error: 'Missing required fields: workspacePath, extensionName, extensionType',
        code: 'MISSING_REQUIRED_FIELD'
      });
    }
    const result = await ExtensionService.uninstallFromWorkspace(extensionName, extensionType, workspacePath);
    if (result.success) {
      res.json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    res.status(500).json({ error: error.message, code: 'INTERNAL_ERROR' });
  }
});

// GET /api/workspaces/extensions - 获取工作区已安装扩展
router.get('/workspaces/extensions', async (req, res) => {
  try {
    const { workspacePath } = req.query;
    if (!workspacePath) {
      return res.status(400).json({
        error: 'Missing required query parameter: workspacePath',
        code: 'MISSING_REQUIRED_PARAMETER'
      });
    }
    const result = await ExtensionService.getWorkspaceExtensions(workspacePath);
    if (result.success) {
      res.json(result);
    } else {
      res.status(404).json(result);
    }
  } catch (error) {
    res.status(500).json({ error: error.message, code: 'INTERNAL_ERROR' });
  }
});

// GET /api/templates - 获取模板列表
router.get('/templates', async (req, res) => {
  try {
    const result = await ExtensionService.getTemplates(req.query);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message, code: 'INTERNAL_ERROR' });
  }
});

// POST /api/extensions/from-template - 基于模板创建扩展
router.post('/extensions/from-template', async (req, res) => {
  try {
    const { templateId, name, parameters } = req.body;
    if (!templateId || !name) {
      return res.status(400).json({
        error: 'Missing required fields: templateId, name',
        code: 'MISSING_REQUIRED_FIELD'
      });
    }
    const result = await ExtensionService.createFromTemplate(templateId, { name, parameters });
    if (result.success) {
      res.status(201).json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    res.status(500).json({ error: error.message, code: 'INTERNAL_ERROR' });
  }
});

module.exports = router;
