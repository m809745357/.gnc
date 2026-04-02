const express = require('express');
const BudgetService = require('../services/budget');

const router = express.Router();

// GET /api/budgets - 获取所有预算设置
router.get('/budgets', async (req, res) => {
  try {
    const budgets = await BudgetService.getAllBudgets();
    res.json(budgets);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST /api/budgets - 设置预算
router.post('/budgets', async (req, res) => {
  try {
    const result = await BudgetService.setBudget(req.body);

    if (result.success) {
      res.status(201).json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/budgets/check/all - 检查所有预算状态
// 必须放在 /:configName 之前，否则 'check' 会被当作 configName
router.get('/budgets/check/all', async (req, res) => {
  try {
    const statuses = await BudgetService.checkAllBudgets();
    res.json(statuses);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/budgets/:configName - 获取特定配置的预算设置
router.get('/budgets/:configName', async (req, res) => {
  try {
    const { configName } = req.params;
    const budget = await BudgetService.getBudget(configName);

    if (!budget) {
      return res.status(404).json({ error: 'Budget not found' });
    }

    res.json(budget);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// PUT /api/budgets/:configName - 更新预算
router.put('/budgets/:configName', async (req, res) => {
  try {
    const data = { ...req.body, config_name: req.params.configName };
    const result = await BudgetService.setBudget(data);

    if (result.success) {
      res.json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// DELETE /api/budgets/:configName - 删除预算设置
router.delete('/budgets/:configName', async (req, res) => {
  try {
    const { configName } = req.params;
    const result = await BudgetService.deleteBudget(configName);

    if (result.success) {
      res.json({ message: 'Budget deleted successfully' });
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/budgets/:configName/check - 检查预算状态
router.get('/budgets/:configName/check', async (req, res) => {
  try {
    const { configName } = req.params;
    const status = await BudgetService.checkBudget(configName);
    res.json(status);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
