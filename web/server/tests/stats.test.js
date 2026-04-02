const StatsService = require('../src/services/stats');
const { initDB, closeDB } = require('../src/db/sqlite');
const path = require('path');
const fs = require('fs');

describe('Stats Service', () => {
  const testDbPath = path.join(__dirname, 'test-stats.db');

  beforeEach(() => {
    initDB(testDbPath);
  });

  afterEach(() => {
    closeDB();
    if (fs.existsSync(testDbPath)) {
      fs.unlinkSync(testDbPath);
    }
  });

  test('should record token usage', async () => {
    const data = {
      workspace_id: 'test-workspace',
      config_name: 'glm-pro',
      model_name: 'glm-4.7',
      session_id: 'session-123',
      input_tokens: 1500,
      output_tokens: 800,
      total_tokens: 2300,
      estimated_cost: 0.023,
      event_type: 'session_end'
    };

    const result = await StatsService.recordTokenUsage(data);
    expect(result.success).toBe(true);
    expect(result.id).toBeDefined();
  });

  test('should validate required fields', async () => {
    const data = {
      config_name: 'glm-pro'
      // 缺少必需字段
    };

    const result = await StatsService.recordTokenUsage(data);
    expect(result.success).toBe(false);
    expect(result.error).toBeDefined();
  });

  test('should get summary by config', async () => {
    await StatsService.recordTokenUsage({
      workspace_id: 'test-workspace',
      config_name: 'glm-pro',
      model_name: 'glm-4.7',
      input_tokens: 1000,
      output_tokens: 500,
      total_tokens: 1500,
      event_type: 'session_end'
    });

    const summary = await StatsService.getSummaryByConfig('glm-pro');
    expect(summary.total).toBeDefined();
    expect(summary.total.total_tokens).toBeGreaterThan(0);
  });
});