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

describe('ExtensionService.updateExtension', () => {
  beforeEach(async () => {
    // 清理测试数据
    try {
      await db.execute('DELETE FROM extensions WHERE name LIKE \'test-%\'');
    } catch (e) {
      // 表可能还不存在，忽略
    }
  });

  test('should update an existing extension', async () => {
    // 首先创建一个扩展
    const created = await ExtensionService.createExtension({
      name: 'test-update',
      type: 'command',
      description: 'Original description',
      content: '# Original Content'
    });

    // 然后更新它
    const result = await ExtensionService.updateExtension(created.data.id, {
      description: 'Updated description'
    });

    expect(result.success).toBe(true);
    expect(result.data.description).toBe('Updated description');
  });

  test('should return error for non-existent extension', async () => {
    const result = await ExtensionService.updateExtension(99999, {
      description: 'Updated description'
    });

    expect(result.success).toBe(false);
    expect(result.error).toBe('Extension not found');
  });

  test('should return error when no valid fields to update', async () => {
    const created = await ExtensionService.createExtension({
      name: 'test-no-valid-fields',
      type: 'command',
      content: 'test content'
    });

    const result = await ExtensionService.updateExtension(created.data.id, {
      invalidField: 'value',
      anotherInvalid: 'value'
    });

    expect(result.success).toBe(false);
    expect(result.error).toBe('No valid fields to update');
  });

  test('should update multiple fields at once', async () => {
    const created = await ExtensionService.createExtension({
      name: 'test-multiple-update',
      type: 'command',
      description: 'Original description',
      content: 'Original content',
      tags: ['original']
    });

    const result = await ExtensionService.updateExtension(created.data.id, {
      description: 'Updated description',
      tags: ['updated', 'tags'],
      category: 'development',
      version: '2.0.0',
      author: 'test-author'
    });

    expect(result.success).toBe(true);
    expect(result.data.description).toBe('Updated description');
    expect(result.data.tags).toEqual(['updated', 'tags']);
    expect(result.data.category).toBe('development');
    expect(result.data.version).toBe('2.0.0');
    expect(result.data.author).toBe('test-author');
  });

  test('should not update name and type fields', async () => {
    const created = await ExtensionService.createExtension({
      name: 'test-protected-fields',
      type: 'command',
      content: 'test content'
    });

    const result = await ExtensionService.updateExtension(created.data.id, {
      name: 'new-name',
      type: 'agent',
      description: 'Updated description'
    });

    expect(result.success).toBe(true);
    // name 和 type 应该保持不变
    expect(result.data.name).toBe('test-protected-fields');
    expect(result.data.type).toBe('command');
    // 只有 description 应该被更新
    expect(result.data.description).toBe('Updated description');
  });
});

describe('ExtensionService.deleteExtension', () => {
  beforeEach(async () => {
    // 清理测试数据
    try {
      await db.execute('DELETE FROM extensions WHERE name LIKE \'test-%\'');
    } catch (e) {
      // 表可能还不存在，忽略
    }
  });

  test('should delete an extension', async () => {
    // 首先创建一个扩展
    const created = await ExtensionService.createExtension({
      name: 'test-delete',
      type: 'command',
      content: '# Delete Me'
    });

    // 然后删除它
    const result = await ExtensionService.deleteExtension(created.data.id);
    expect(result.success).toBe(true);

    // 验证它已被删除
    const found = await ExtensionService.getExtension(created.data.id);
    expect(found).toBeNull();
  });

  test('should return error for non-existent extension', async () => {
    const result = await ExtensionService.deleteExtension(99999);
    expect(result.success).toBe(false);
    expect(result.error).toBe('Extension not found');
  });
});

describe('ExtensionService.getTemplates', () => {
  beforeEach(async () => {
    // 清理测试数据
    try {
      await db.execute('DELETE FROM extension_templates WHERE name LIKE \'test-%\'');
    } catch (e) {
      // 表可能还不存在，忽略
    }
  });

  test('should return empty array when no templates exist', async () => {
    const result = await ExtensionService.getTemplates();
    expect(result.items).toEqual([]);
  });
});

describe('ExtensionService.createFromTemplate', () => {
  beforeEach(async () => {
    // 清理测试数据
    try {
      await db.execute('DELETE FROM extension_templates WHERE name LIKE \'test-%\'');
      await db.execute('DELETE FROM extensions WHERE name LIKE \'test-%\'');
    } catch (e) {
      // 表可能还不存在，忽略
    }
  });

  test('should create extension from template', async () => {
    // 首先创建一个模板
    const insertResult = await db.execute(
      `INSERT INTO extension_templates (name, type, description, content, parameters) VALUES (?, ?, ?, ?, ?)`,
      ['test-basic-command', 'command', 'Basic command template', '# {{name}}\n\n{{description}}', JSON.stringify({ name: { type: 'string' }, description: { type: 'string' } })]
    );

    const templateId = insertResult.insertId;

    // 然后从模板创建扩展
    const result = await ExtensionService.createFromTemplate(templateId, {
      name: 'test-my-command',
      parameters: { name: 'My Command', description: 'My custom command' }
    });

    if (!result.success) {
      console.log('Error:', result.error);
    }

    expect(result.success).toBe(true);
    expect(result.data.content).toContain('My Command');
    expect(result.data.content).toContain('My custom command');
    expect(result.data.name).toBe('test-my-command');
    expect(result.data.type).toBe('command');
  });

  test('should fail when template not found', async () => {
    const result = await ExtensionService.createFromTemplate(99999, {
      name: 'test-nonexistent',
      parameters: {}
    });

    expect(result.success).toBe(false);
    expect(result.error).toBe('Template not found');
  });

  test('should fail when name is missing', async () => {
    const result = await ExtensionService.createFromTemplate(1, {
      parameters: {}
    });

    expect(result.success).toBe(false);
    expect(result.error).toBe('Missing required field: name');
  });
});
