// cli/src/tests/workspace-db.test.mjs
import { describe, it, beforeEach, afterEach } from 'node:test';
import { strict as assert } from 'node:assert';
import { unlinkSync, existsSync } from 'fs';
import Database from 'better-sqlite3';
import { readFileSync } from 'fs';
import { WorkspaceDB } from '../services/workspace-db.mjs';

describe('WorkspaceDB', () => {
  let db;
  let workspaceDB;
  const testDbPath = 'test-workspace-db.db';

  beforeEach(() => {
    if (existsSync(testDbPath)) {
      unlinkSync(testDbPath);
    }
    db = new Database(testDbPath);
    const schema = readFileSync('web/server/src/db/gnc-schema.sql', 'utf-8');
    db.exec(schema);
    workspaceDB = new WorkspaceDB(db);
  });

  afterEach(() => {
    if (db) {
      db.close();
    }
    if (existsSync(testDbPath)) {
      unlinkSync(testDbPath);
    }
  });

  it('应该创建新工作区', () => {
    const workspace = {
      name: 'test-workspace',
      path: 'D:/test',
      shell: 'powershell',
      description: 'Test workspace'
    };

    const result = workspaceDB.create(workspace);
    assert.ok(result.changes > 0);

    const retrieved = workspaceDB.getByPath('D:/test');
    assert.equal(retrieved.name, 'test-workspace');
  });

  it('应该获取所有工作区', () => {
    workspaceDB.create({ name: 'ws1', path: 'D:/ws1' });
    workspaceDB.create({ name: 'ws2', path: 'D:/ws2' });

    const workspaces = workspaceDB.getAll();
    assert.equal(workspaces.length, 2);
  });

  it('应该根据ID获取工作区', () => {
    const created = workspaceDB.create({
      id: 'test-id-123',
      name: 'test',
      path: 'D:/test',
      shell: 'bash'
    });

    const retrieved = workspaceDB.getById('test-id-123');
    assert.equal(retrieved.name, 'test');
  });

  it('应该更新工作区', () => {
    workspaceDB.create({
      id: 'test-id',
      name: 'Old Name',
      path: 'D:/test',
      shell: 'powershell'
    });

    workspaceDB.update('test-id', {
      name: 'New Name',
      shell: 'bash'
    });

    const updated = workspaceDB.getById('test-id');
    assert.equal(updated.name, 'New Name');
    assert.equal(updated.shell, 'bash');
  });

  it('应该删除工作区', () => {
    workspaceDB.create({
      id: 'test-id',
      name: 'test',
      path: 'D:/test'
    });

    let exists = workspaceDB.getById('test-id');
    assert.ok(exists);

    workspaceDB.delete('test-id');
    exists = workspaceDB.getById('test-id');
    assert.ok(!exists);
  });

  it('应该设置和获取激活工作区', () => {
    workspaceDB.create({
      id: 'test-id',
      name: 'test',
      path: 'D:/test',
      is_active: 0
    });

    workspaceDB.setActive('test-id', true);
    const active = workspaceDB.getActive();
    assert.equal(active.length, 1);
    assert.equal(active[0].id, 'test-id');
  });

  it('应该阻止路径重复', () => {
    workspaceDB.create({
      id: 'id1',
      name: 'ws1',
      path: 'D:/test'
    });

    assert.throws(() => {
      workspaceDB.create({
        id: 'id2',
        name: 'ws2',
        path: 'D:/test'
      });
    });
  });
});
