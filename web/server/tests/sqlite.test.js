const { initDB, getDB, query, run, closeDB } = require('../src/db/sqlite');
const path = require('path');
const fs = require('fs');

describe('SQLite Database', () => {
  const testDbPath = path.join(__dirname, 'test-stats.db');

  afterEach(() => {
    // 清理测试数据库
    closeDB();
    if (fs.existsSync(testDbPath)) {
      fs.unlinkSync(testDbPath);
    }
  });

  test('should initialize database', async () => {
    const db = await initDB(testDbPath);
    expect(db).toBeDefined();
    // 数据库文件应该已经创建
    expect(fs.existsSync(testDbPath)).toBe(true);
  });

  test('should create tables', async () => {
    await initDB(testDbPath);
    // sql.js 的 sqlite_master 表查询语法不同
    const tables = await query("SELECT name FROM sqlite_master WHERE type='table'");
    const tableNames = tables.map(t => t.name);
    expect(tableNames).toContain('token_usage');
    expect(tableNames).toContain('daily_stats');
    expect(tableNames).toContain('budget_settings');
  });

  test('should insert and query token_usage record', async () => {
    await initDB(testDbPath);

    const result = await run(`
      INSERT INTO token_usage (workspace_id, config_name, model_name, session_id, input_tokens, output_tokens, total_tokens, estimated_cost, event_type)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      'test-workspace',
      'test-config',
      'test-model',
      'session-123',
      1000,
      500,
      1500,
      0.015,
      'session_end'
    ]);

    expect(result.changes).toBeGreaterThanOrEqual(1);

    const records = await query('SELECT * FROM token_usage WHERE workspace_id = ?', ['test-workspace']);
    expect(records.length).toBeGreaterThanOrEqual(1);
    expect(records[0].workspace_id).toBe('test-workspace');
    expect(records[0].total_tokens).toBe(1500);
  });
});