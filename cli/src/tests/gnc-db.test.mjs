// cli/src/tests/gnc-db.test.mjs
import { describe, it, beforeEach, afterEach } from 'node:test';
import { strict as assert } from 'node:assert';
import { unlinkSync, existsSync } from 'fs';
import { GNCDB } from '../services/gnc-db.mjs';

describe('GNCDB', () => {
  let db;
  const testDbPath = 'test-gnc.db';

  beforeEach(() => {
    // 清理旧测试数据库
    if (existsSync(testDbPath)) {
      unlinkSync(testDbPath);
    }
  });

  afterEach(() => {
    if (db) {
      db.close();
    }
    // 清理测试数据库
    if (existsSync(testDbPath)) {
      unlinkSync(testDbPath);
    }
  });

  it('应该创建数据库并初始化表', () => {
    db = new GNCDB(testDbPath);

    // 验证表是否创建
    const tables = db.db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();
    const tableNames = tables.map(t => t.name);

    assert.ok(tableNames.includes('configs'), 'configs 表应该存在');
    assert.ok(tableNames.includes('workspaces'), 'workspaces 表应该存在');
    assert.ok(tableNames.includes('default_config'), 'default_config 表应该存在');
  });

  it('应该配置性能优化参数', () => {
    db = new GNCDB(testDbPath);

    const journalMode = db.db.pragma('journal_mode', { simple: true });
    const synchronous = db.db.pragma('synchronous', { simple: true });

    assert.equal(journalMode, 'wal', '应该使用 WAL 模式');
    assert.equal(synchronous, 1, 'synchronous 应该是 NORMAL (1)');
  });

  it('应该正确关闭数据库连接', () => {
    db = new GNCDB(testDbPath);
    db.close();

    // 尝试查询应该失败
    assert.throws(() => {
      db.db.prepare('SELECT 1').get();
    });
  });
});
