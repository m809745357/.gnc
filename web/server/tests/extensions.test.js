const ExtensionService = require('../src/services/extensions');
const db = require('../src/db/mysql');

describe('ExtensionService.getExtensions', () => {
  beforeAll(() => {
    // 确保环境变量已设置
    process.env.MYSQL_HOST = process.env.MYSQL_HOST || 'localhost';
    process.env.MYSQL_USER = process.env.MYSQL_USER || 'root';
    process.env.MYSQL_PASSWORD = process.env.MYSQL_PASSWORD || '';
    process.env.MYSQL_DATABASE = process.env.MYSQL_DATABASE || 'gnc_database';
  });

  beforeEach(async () => {
    // 清理测试数据
    try {
      await db.execute('DELETE FROM extensions WHERE name LIKE \'test-%\'');
    } catch (e) {
      // 表可能还不存在，忽略
    }
  });

  test('should return empty array when no extensions exist', async () => {
    const result = await ExtensionService.getExtensions();
    expect(result.items).toEqual([]);
    expect(result.total).toBe(0);
    expect(result.page).toBe(1);
    expect(result.pageSize).toBe(20);
  });

  test('should support type filtering', async () => {
    const result = await ExtensionService.getExtensions({ type: 'command' });
    expect(result).toHaveProperty('items');
    expect(result).toHaveProperty('total');
    expect(result).toHaveProperty('page');
    expect(result).toHaveProperty('pageSize');
  });

  test('should support tag filtering', async () => {
    const result = await ExtensionService.getExtensions({ tag: 'productivity' });
    expect(result).toHaveProperty('items');
    expect(result).toHaveProperty('total');
  });

  test('should support search functionality', async () => {
    const result = await ExtensionService.getExtensions({ search: 'test' });
    expect(result).toHaveProperty('items');
    expect(result).toHaveProperty('total');
  });

  test('should support pagination', async () => {
    const result = await ExtensionService.getExtensions({ page: 2, pageSize: 10 });
    expect(result.page).toBe(2);
    expect(result.pageSize).toBe(10);
  });

  test('should support combined filters', async () => {
    const result = await ExtensionService.getExtensions({
      type: 'command',
      tag: 'productivity',
      search: 'test',
      page: 1,
      pageSize: 10
    });
    expect(result).toHaveProperty('items');
    expect(result).toHaveProperty('total');
  });

  test('should return extensions with correct structure', async () => {
    // 创建一个测试扩展
    await db.execute(
      `INSERT INTO extensions (name, type, description, content, tags, category, version, author)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      ['test-extension', 'command', 'Test description', 'console.log("test")', JSON.stringify(['test']), 'productivity', '1.0.0', 'test-author']
    );

    const result = await ExtensionService.getExtensions({ search: 'test-extension' });

    expect(result.items.length).toBeGreaterThan(0);
    expect(result.items[0]).toMatchObject({
      name: 'test-extension',
      type: 'command',
      description: 'Test description',
      version: '1.0.0',
      author: 'test-author'
    });
    expect(Array.isArray(result.items[0].tags)).toBe(true);
  });
});

describe('ExtensionService.getExtension', () => {
  beforeEach(async () => {
    // 清理测试数据
    try {
      await db.execute('DELETE FROM extensions WHERE name LIKE \'test-%\'');
    } catch (e) {
      // 表可能还不存在，忽略
    }
  });

  test('should return null for non-existent extension', async () => {
    const result = await ExtensionService.getExtension(99999);
    expect(result).toBeNull();
  });

  test('should return extension by id', async () => {
    // 创建一个测试扩展
    const result = await db.execute(
      `INSERT INTO extensions (name, type, description, content, tags, category, version, author)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      ['test-get-extension', 'command', 'Test description', 'console.log("test")', JSON.stringify(['test']), 'productivity', '1.0.0', 'test-author']
    );

    const extension = await ExtensionService.getExtension(result.insertId);

    expect(extension).not.toBeNull();
    expect(extension).toMatchObject({
      id: result.insertId,
      name: 'test-get-extension',
      type: 'command',
      description: 'Test description',
      version: '1.0.0',
      author: 'test-author'
    });
    expect(Array.isArray(extension.tags)).toBe(true);
  });
});

describe('ExtensionService.createExtension', () => {
  beforeEach(async () => {
    // 清理测试数据
    try {
      await db.execute('DELETE FROM extensions WHERE name LIKE \'test-%\'');
    } catch (e) {
      // 表可能还不存在，忽略
    }
  });

  test('should create a new extension', async () => {
    const data = {
      name: 'test-commit',
      type: 'command',
      description: 'Test commit command',
      content: '# Test Commit\n\nPlease create a commit.',
      tags: ['git', 'test'],
      category: 'development'
    };

    const result = await ExtensionService.createExtension(data);
    expect(result.success).toBe(true);
    expect(result.data.id).toBeDefined();
    expect(result.data.name).toBe('test-commit');
  });

  test('should fail with missing required fields', async () => {
    const result = await ExtensionService.createExtension({
      name: 'test-missing'
    });

    expect(result.success).toBe(false);
    expect(result.error).toContain('Missing required fields');
  });

  test('should fail with invalid type', async () => {
    const result = await ExtensionService.createExtension({
      name: 'test-invalid-type',
      type: 'invalid-type',
      content: 'test content'
    });

    expect(result.success).toBe(false);
    expect(result.error).toContain('Invalid type');
  });

  test('should fail with duplicate extension', async () => {
    const data = {
      name: 'test-duplicate',
      type: 'command',
      content: 'test content'
    };

    // 创建第一个扩展
    await ExtensionService.createExtension(data);

    // 尝试创建重复扩展
    const result = await ExtensionService.createExtension(data);

    expect(result.success).toBe(false);
    expect(result.error).toContain('already exists');
  });
});
