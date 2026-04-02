const BudgetService = require('../src/services/budget');
const { initDB, closeDB } = require('../src/db/sqlite');
const path = require('path');
const fs = require('fs');

describe('Budget Service', () => {
  const testDbPath = path.join(__dirname, 'test-budget.db');

  beforeEach(() => {
    initDB(testDbPath);
  });

  afterEach(() => {
    closeDB();
    if (fs.existsSync(testDbPath)) {
      fs.unlinkSync(testDbPath);
    }
  });

  test('should create a new budget', async () => {
    const data = {
      config_name: 'glm-pro',
      period: 'daily',
      token_limit: 100000,
      cost_limit: 1.0,
      alert_threshold: 0.8
    };

    const result = await BudgetService.setBudget(data);
    expect(result.success).toBe(true);
    expect(result.action).toBe('created');
  });

  test('should validate required fields', async () => {
    const data = {
      config_name: 'glm-pro'
      // 缺少 period
    };

    const result = await BudgetService.setBudget(data);
    expect(result.success).toBe(false);
    expect(result.error).toContain('Missing required field');
  });

  test('should validate period type', async () => {
    const data = {
      config_name: 'glm-pro',
      period: 'invalid',
      token_limit: 100000
    };

    const result = await BudgetService.setBudget(data);
    expect(result.success).toBe(false);
    expect(result.error).toContain('Invalid period');
  });

  test('should require at least one limit', async () => {
    const data = {
      config_name: 'glm-pro',
      period: 'daily'
    };

    const result = await BudgetService.setBudget(data);
    expect(result.success).toBe(false);
    expect(result.error).toContain('At least one of token_limit or cost_limit');
  });

  test('should update existing budget', async () => {
    const data = {
      config_name: 'glm-pro',
      period: 'daily',
      token_limit: 100000
    };

    await BudgetService.setBudget(data);

    const updateData = {
      ...data,
      token_limit: 200000
    };

    const result = await BudgetService.setBudget(updateData);
    expect(result.success).toBe(true);
    expect(result.action).toBe('updated');
  });

  test('should get budget by config name', async () => {
    const data = {
      config_name: 'glm-pro',
      period: 'daily',
      token_limit: 100000
    };

    await BudgetService.setBudget(data);

    const budget = await BudgetService.getBudget('glm-pro');
    expect(budget).toBeDefined();
    expect(budget.config_name).toBe('glm-pro');
    expect(budget.is_enabled).toBe(true);
  });

  test('should return null for non-existent budget', async () => {
    const budget = await BudgetService.getBudget('non-existent');
    expect(budget).toBeNull();
  });

  test('should get all budgets', async () => {
    await BudgetService.setBudget({
      config_name: 'glm-pro',
      period: 'daily',
      token_limit: 100000
    });

    await BudgetService.setBudget({
      config_name: 'glm-flash',
      period: 'weekly',
      cost_limit: 0.5
    });

    const budgets = await BudgetService.getAllBudgets();
    expect(budgets.length).toBe(2);
  });

  test('should delete budget', async () => {
    await BudgetService.setBudget({
      config_name: 'glm-pro',
      period: 'daily',
      token_limit: 100000
    });

    const result = await BudgetService.deleteBudget('glm-pro');
    expect(result.success).toBe(true);

    const budget = await BudgetService.getBudget('glm-pro');
    expect(budget).toBeNull();
  });

  test('should return no budget status when none exists', async () => {
    const status = await BudgetService.checkBudget('glm-pro');
    expect(status.has_budget).toBe(false);
    expect(status.alerts).toEqual([]);
  });

  test('should return no budget status when disabled', async () => {
    await BudgetService.setBudget({
      config_name: 'glm-pro',
      period: 'daily',
      token_limit: 100000,
      is_enabled: false
    });

    const status = await BudgetService.checkBudget('glm-pro');
    expect(status.has_budget).toBe(false);
  });
});
