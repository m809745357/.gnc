const mysql = require('../../db/pool');
const db = require('../../db/mysql');

describe('MySQL Connection Pool', () => {
  beforeAll(() => {
    // 设置测试环境变量
    process.env.MYSQL_HOST = process.env.MYSQL_HOST || 'localhost';
    process.env.MYSQL_USER = process.env.MYSQL_USER || 'root';
    process.env.MYSQL_PASSWORD = process.env.MYSQL_PASSWORD || '';
    process.env.MYSQL_DATABASE = process.env.MYSQL_DATABASE || 'gnc_test';
  });

  test('should create pool successfully', () => {
    const pool = mysql.getPool();
    expect(pool).toBeDefined();
  });

  test('should execute simple query', async () => {
    const pool = mysql.getPool();
    const [rows] = await pool.promise().query('SELECT 1 as val');
    expect(rows[0].val).toBe(1);
  });

  afterAll(async () => {
    await mysql.closePool();
  });
});

describe('MySQL DB Layer', () => {
  beforeAll(() => {
    process.env.MYSQL_HOST = process.env.MYSQL_HOST || 'localhost';
    process.env.MYSQL_USER = process.env.MYSQL_USER || 'root';
    process.env.MYSQL_PASSWORD = process.env.MYSQL_PASSWORD || '';
    process.env.MYSQL_DATABASE = process.env.MYSQL_DATABASE || 'gnc_test';
  });

  describe('query()', () => {
    test('should return multiple rows', async () => {
      const results = await db.query('SELECT 1 as val UNION SELECT 2 as val');
      expect(results.length).toBe(2);
      expect(results[0].val).toBe(1);
    });
  });

  describe('queryOne()', () => {
    test('should return single row', async () => {
      const row = await db.queryOne('SELECT 1 as val');
      expect(row.val).toBe(1);
    });

    test('should return null for no results', async () => {
      const row = await db.queryOne('SELECT 1 as val WHERE 1 = 0');
      expect(row).toBeNull();
    });
  });

  afterAll(async () => {
    await mysql.closePool();
  });
});
