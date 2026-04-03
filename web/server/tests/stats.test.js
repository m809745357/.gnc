const statsService = require('../src/services/stats');
const db = require('../src/db/mysql');

describe('Stats Service (MySQL)', () => {
  beforeAll(() => {
    process.env.MYSQL_HOST = process.env.MYSQL_HOST || 'localhost';
    process.env.MYSQL_USER = process.env.MYSQL_USER || 'root';
    process.env.MYSQL_PASSWORD = process.env.MYSQL_PASSWORD || '';
    process.env.MYSQL_DATABASE = process.env.MYSQL_DATABASE || 'gnc_database';
  });

  beforeEach(async () => {
    // 清理测试数据
    try {
      await db.execute('DELETE FROM token_usage WHERE workspace_id LIKE \'test-%\'');
      await db.execute('DELETE FROM daily_stats WHERE config_name LIKE \'test-%\'');
    } catch (e) {
      // 表可能还不存在
    }
  });

  test('should record token usage', async () => {
    const data = {
      workspace_id: 'test-workspace',
      config_name: 'test-config',
      model_name: 'test-model',
      session_id: 'session-123',
      input_tokens: 1500,
      output_tokens: 800,
      total_tokens: 2300,
      estimated_cost: 0.023,
      event_type: 'session_end'
    };

    const result = await statsService.recordTokenUsage(data);
    expect(result.success).toBe(true);
    expect(result.id).toBeDefined();
  });

  test('should validate required fields', async () => {
    const data = {
      config_name: 'test-config'
      // 缺少必需字段
    };

    const result = await statsService.recordTokenUsage(data);
    expect(result.success).toBe(false);
    expect(result.error).toContain('Missing required field');
  });

  test('should reject negative token values', async () => {
    const data = {
      workspace_id: 'test-workspace',
      config_name: 'test-config',
      model_name: 'test-model',
      event_type: 'test',
      input_tokens: -100,
      output_tokens: 50,
      total_tokens: -50
    };

    const result = await statsService.recordTokenUsage(data);
    expect(result.success).toBe(false);
    expect(result.error).toContain('cannot be negative');
  });

  test('should get summary by config', async () => {
    await statsService.recordTokenUsage({
      workspace_id: 'test-workspace-summary',
      config_name: 'test-config',
      model_name: 'test-model',
      input_tokens: 1000,
      output_tokens: 500,
      total_tokens: 1500,
      event_type: 'session_end'
    });

    const summary = await statsService.getSummaryByConfig('test-config');
    expect(summary).toBeDefined();
    expect(summary.total.total_tokens).toBeGreaterThan(0);
  });

  test('should get summary with options', async () => {
    const summary = await statsService.getSummary({ days: 7 });
    expect(summary).toBeDefined();
    expect(summary.summary).toBeInstanceOf(Array);
  });
});
