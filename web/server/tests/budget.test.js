const budgetService = require('../src/services/budget');
const db = require('../src/db/mysql');

describe('Budget Service (MySQL)', () => {
  beforeAll(() => {
    process.env.MYSQL_HOST = process.env.MYSQL_HOST || 'localhost';
    process.env.MYSQL_USER = process.env.MYSQL_USER || 'root';
    process.env.MYSQL_PASSWORD = process.env.MYSQL_PASSWORD || '';
    process.env.MYSQL_DATABASE = process.env.MYSQL_DATABASE || 'gnc_database';
  });

  beforeEach(async () => {
    // 清理测试数据
    try {
      await db.execute('DELETE FROM budget_settings WHERE config_name LIKE \'test-%\'');
    } catch (e) {
      // 表可能还不存在
    }
  });

  test('should create a new budget', async () => {
    const data = {
      config_name: 'test-budget',
      period: 'daily',
      token_limit: 100000,
      cost_limit: 1.0,
      alert_threshold: 0.8
    };

    const result = await budgetService.setBudget(data);
    expect(result.success).toBe(true);
    expect(result.action).toBe('created');
  });

  test('should validate required fields', async () => {
    const data = {
      config_name: 'test-budget'
      // 缺少 period
    };

    const result = await budgetService.setBudget(data);
    expect(result.success).toBe(false);
    expect(result.error).toContain('Missing required field');
  });

  test('should validate period type', async () => {
    const data = {
      config_name: 'test-budget',
      period: 'invalid',
      token_limit: 100000
    };

    const result = await budgetService.setBudget(data);
    expect(result.success).toBe(false);
    expect(result.error).toContain('Invalid period');
  });

  test('should require at least one limit', async () => {
    const data = {
      config_name: 'test-budget',
      period: 'daily'
    };

    const result = await budgetService.setBudget(data);
    expect(result.success).toBe(false);
    expect(result.error).toContain('At least one of token_limit or cost_limit');
  });

  test('should update existing budget', async () => {
    await budgetService.setBudget({
      config_name: 'test-budget-update',
      period: 'daily',
      token_limit: 100000
    });

    const result = await budgetService.setBudget({
      config_name: 'test-budget-update',
      token_limit: 200000
    });

    expect(result.success).toBe(true);
    expect(result.action).toBe('updated');
  });

  test('should get budget by config name', async () => {
    await budgetService.setBudget({
      config_name: 'test-budget-get',
      period: 'daily',
      token_limit: 100000
    });

    const budget = await budgetService.getBudget('test-budget-get');
    expect(budget).toBeDefined();
    expect(budget.config_name).toBe('test-budget-get');
    expect(budget.is_enabled).toBe(true);
  });

  test('should return null for non-existent budget', async () => {
    const budget = await budgetService.getBudget('nonexistent-budget');
    expect(budget).toBeNull();
  });

  test('should get all budgets', async () => {
    await budgetService.setBudget({
      config_name: 'test-budget-all-1',
      period: 'daily',
      token_limit: 100000
    });

    await budgetService.setBudget({
      config_name: 'test-budget-all-2',
      period: 'weekly',
      cost_limit: 0.5
    });

    const budgets = await budgetService.getAllBudgets();
    expect(budgets.length).toBeGreaterThanOrEqual(2);
  });

  test('should delete budget', async () => {
    await budgetService.setBudget({
      config_name: 'test-budget-delete',
      period: 'daily',
      token_limit: 100000
    });

    const result = await budgetService.deleteBudget('test-budget-delete');
    expect(result.success).toBe(true);

    const budget = await budgetService.getBudget('test-budget-delete');
    expect(budget).toBeNull();
  });

  test('should return no budget status when none exists', async () => {
    const status = await budgetService.checkBudget('nonexistent-budget');
    expect(status.has_budget).toBe(false);
    expect(status.alerts).toEqual([]);
  });

  test('should return no budget status when disabled', async () => {
    await budgetService.setBudget({
      config_name: 'test-budget-disabled',
      period: 'daily',
      token_limit: 100000,
      is_enabled: false
    });

    const status = await budgetService.checkBudget('test-budget-disabled');
    expect(status.has_budget).toBe(false);
  });

  test('should check budget and return alerts when exceeded', async () => {
    await budgetService.setBudget({
      config_name: 'test-budget-alert',
      period: 'daily',
      token_limit: 100,
      alert_threshold: 0.8
    });

    // 记录使用量超过阈值
    await db.insert('token_usage', {
      workspace_id: 'test-alert',
      config_name: 'test-budget-alert',
      model_name: 'test-model',
      event_type: 'test',
      input_tokens: 90,
      output_tokens: 0,
      total_tokens: 90
    });

    const status = await budgetService.checkBudget('test-budget-alert');
    expect(status.has_budget).toBe(true);
    expect(status.alerts.length).toBeGreaterThan(0);
    expect(status.alerts[0].type).toBe('warning');
  });
});
