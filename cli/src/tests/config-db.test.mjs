// cli/src/tests/config-db.test.mjs
import { describe, it, beforeEach, afterEach } from 'node:test';
import { strict as assert } from 'node:assert';
import { unlinkSync, existsSync } from 'fs';
import Database from 'better-sqlite3';
import { readFileSync } from 'fs';
import { ConfigDB } from '../services/config-db.mjs';

describe('ConfigDB', () => {
  let db;
  let configDB;
  const testDbPath = 'test-config-db.db';

  beforeEach(() => {
    if (existsSync(testDbPath)) {
      unlinkSync(testDbPath);
    }
    db = new Database(testDbPath);
    // 手动初始化 schema
    const schema = readFileSync('web/server/src/db/gnc-schema.sql', 'utf-8');
    db.exec(schema);
    configDB = new ConfigDB(db);
  });

  afterEach(() => {
    if (db) {
      db.close();
    }
    if (existsSync(testDbPath)) {
      unlinkSync(testDbPath);
    }
  });

  it('应该创建新配置', () => {
    const config = {
      id: 'test-provider',
      name: 'test-config',
      display_name: 'Test Config',
      website: 'https://example.com',
      auth_token: 'test-token',
      base_url: 'https://api.example.com',
      default_model: 'test-model'
    };

    const result = configDB.create(config);
    assert.ok(result.changes > 0);

    const retrieved = configDB.getByName('test-config');
    assert.equal(retrieved.name, 'test-config');
    assert.equal(retrieved.display_name, 'Test Config');
  });

  it('应该获取所有配置', () => {
    configDB.create({
      name: 'config1',
      display_name: 'Config 1',
      auth_token: 'token1',
      base_url: 'url1',
      default_model: 'model1'
    });

    configDB.create({
      name: 'config2',
      display_name: 'Config 2',
      auth_token: 'token2',
      base_url: 'url2',
      default_model: 'model2'
    });

    const configs = configDB.getAll();
    assert.equal(configs.length, 2);
  });

  it('应该更新配置', () => {
    configDB.create({
      name: 'test',
      display_name: 'Old Name',
      auth_token: 'token',
      base_url: 'url',
      default_model: 'model'
    });

    configDB.update('test', {
      display_name: 'New Name',
      auth_token: 'new-token',
      base_url: 'new-url',
      default_model: 'new-model'
    });

    const updated = configDB.getByName('test');
    assert.equal(updated.display_name, 'New Name');
    assert.equal(updated.auth_token, 'new-token');
  });

  it('应该删除配置', () => {
    configDB.create({
      name: 'test',
      display_name: 'Test',
      auth_token: 'token',
      base_url: 'url',
      default_model: 'model'
    });

    let exists = configDB.getByName('test');
    assert.ok(exists);

    configDB.delete('test');
    exists = configDB.getByName('test');
    assert.ok(!exists);
  });

  it('应该设置和获取默认配置', () => {
    configDB.create({
      name: 'test',
      display_name: 'Test',
      auth_token: 'token',
      base_url: 'url',
      default_model: 'model'
    });

    configDB.setDefault('test');
    const def = configDB.getDefault();
    assert.equal(def.name, 'test');
  });

  it('应该阻止配置名称重复', () => {
    configDB.create({
      name: 'test',
      display_name: 'Test',
      auth_token: 'token',
      base_url: 'url',
      default_model: 'model'
    });

    assert.throws(() => {
      configDB.create({
        name: 'test',
        display_name: 'Test 2',
        auth_token: 'token2',
        base_url: 'url2',
        default_model: 'model2'
      });
    });
  });
});
