// cli/src/tests/config-store.test.mjs
import { describe, it, beforeEach, afterEach } from 'node:test';
import { strict as assert } from 'node:assert';
import { unlinkSync, existsSync } from 'fs';
import Database from 'better-sqlite3';
import { readFileSync } from 'fs';
import { ConfigStore } from '../services/config-store.mjs';

describe('ConfigStore (Updated)', () => {
  let store;
  const testDbPath = 'test-config-store.db';

  beforeEach(() => {
    if (existsSync(testDbPath)) {
      unlinkSync(testDbPath);
    }
  });

  afterEach(() => {
    if (store) {
      store.close();
    }
    if (existsSync(testDbPath)) {
      unlinkSync(testDbPath);
    }
  });

  it('应该保持 getAll 接口兼容', async () => {
    store = new ConfigStore(testDbPath);

    // 先创建测试配置
    store.configDB.create({
      name: 'test-config',
      display_name: 'Test',
      auth_token: 'token',
      base_url: 'url',
      default_model: 'model'
    });

    const configs = await store.getAll();
    assert.ok(Array.isArray(configs));
    assert.equal(configs[0].name, 'test-config');
    assert.equal(configs[0].model, 'model');
  });

  it('应该保持 get 接口兼容并返回完整配置', async () => {
    store = new ConfigStore(testDbPath);

    store.configDB.create({
      name: 'test',
      display_name: 'Test',
      auth_token: 'test-token',
      base_url: 'https://api.test.com',
      default_model: 'test-model'
    });

    const config = await store.get('test');

    assert.equal(config.model, 'test-model');
    assert.equal(config.env.ANTHROPIC_AUTH_TOKEN, 'test-token');
    assert.equal(config.env.ANTHROPIC_BASE_URL, 'https://api.test.com');
    assert.ok(config.hooks);
    assert.ok(config.permissions);
  });

  it('应该保持 exists 接口兼容', async () => {
    store = new ConfigStore(testDbPath);

    store.configDB.create({
      name: 'test',
      display_name: 'Test',
      auth_token: 'token',
      base_url: 'url',
      default_model: 'model'
    });

    assert.ok(await store.exists('test'));
    assert.ok(!await store.exists('nonexistent'));
  });

  it('应该保持 getDefault 接口兼容', async () => {
    store = new ConfigStore(testDbPath);

    store.configDB.create({
      name: 'test',
      display_name: 'Test',
      auth_token: 'token',
      base_url: 'url',
      default_model: 'model'
    });

    await store.setDefault('test');
    const def = await store.getDefault();
    assert.equal(def, 'test');
  });

  it('应该保持 setDefault 接口兼容', async () => {
    store = new ConfigStore(testDbPath);

    store.configDB.create({
      name: 'config1',
      display_name: 'Config 1',
      auth_token: 'token1',
      base_url: 'url1',
      default_model: 'model1'
    });

    await store.setDefault('config1');
    const def = await store.getDefault();
    assert.equal(def, 'config1');
  });

  it('应该保持 writeTempConfig 接口兼容', async () => {
    store = new ConfigStore(testDbPath);

    const testConfig = { test: 'config' };
    const tmpPath = await store.writeTempConfig(testConfig);

    assert.ok(tmpPath);
    assert.ok(tmpPath.includes('gnc-settings-'));
  });

  it('getDefault 应该返回第一个可用配置作为 fallback', async () => {
    store = new ConfigStore(testDbPath);

    // 不设置默认配置
    store.configDB.create({
      name: 'first-config',
      display_name: 'First',
      auth_token: 'token',
      base_url: 'url',
      default_model: 'model'
    });

    const def = await store.getDefault();
    assert.equal(def, 'first-config');
  });
});
