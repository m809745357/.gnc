const express = require('express');
const PromptService = require('../services/prompt');

const router = express.Router();

// GET /api/prompts - 获取模板列表
router.get('/prompts', async (req, res) => {
  try {
    const result = await PromptService.listTemplates(req.query);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/prompts/categories - 获取分类统计
router.get('/prompts/categories', async (req, res) => {
  try {
    const categories = await PromptService.getCategories();
    res.json(categories);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/prompts/:id - 获取单个模板
router.get('/prompts/:id', async (req, res) => {
  try {
    const template = await PromptService.getTemplate(req.params.id);
    if (!template) {
      return res.status(404).json({ error: 'Template not found' });
    }
    res.json(template);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST /api/prompts - 创建模板
router.post('/prompts', async (req, res) => {
  try {
    const result = await PromptService.createTemplate(req.body);
    if (result.success) {
      res.status(201).json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// PUT /api/prompts/:id - 更新模板
router.put('/prompts/:id', async (req, res) => {
  try {
    const result = await PromptService.updateTemplate(req.params.id, req.body);
    if (result.success) {
      res.json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// DELETE /api/prompts/:id - 删除模板
router.delete('/prompts/:id', async (req, res) => {
  try {
    const result = await PromptService.deleteTemplate(req.params.id);
    if (result.success) {
      res.json(result);
    } else {
      res.status(404).json(result);
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST /api/prompts/:id/use - 使用模板
router.post('/prompts/:id/use', async (req, res) => {
  try {
    const result = await PromptService.useTemplate(req.params.id, req.body.variables);
    if (result.success) {
      res.json(result);
    } else {
      res.status(404).json(result);
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// PATCH /api/prompts/:id/favorite - 切换收藏
router.patch('/prompts/:id/favorite', async (req, res) => {
  try {
    const result = await PromptService.toggleFavorite(req.params.id);
    if (result.success) {
      res.json(result);
    } else {
      res.status(404).json(result);
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
