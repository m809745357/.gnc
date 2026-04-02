// cli/src/tests/integration.test.mjs
import { describe, it, beforeEach, afterEach } from 'node:test';
import { strict as assert } from 'node:assert';
import { unlinkSync, existsSync } from 'fs';
import Database from 'better-sqlite3';
import { readFileSync } from 'fs';
import { ConfigDB } from '../services/config-db.mjs';
import { WorkspaceDB } from '../services/workspace-db.mjs';
import { ConfigBuilder } from '../services/config-builder.mjs';
import { ConfigStore } from '../services/config-store.mjs';

describe('GNC SQLite Storage Integration', () => {
  let gncDB;
  let configDB;
  let workspaceDB;
  let store;
  const testDbPath = 'test-integration.db';

  function setupTestDB() {
    if (existsSync(testDbPath)) {
      unlinkSync(testDbPath);
    }
    const db = new Database(testDbPath);
    const schema = readFileSync('web/server/src/db/gnc-schema.sql', 'utf-8');
    db.exec(schema);
    return db;
  }

  beforeEach(() => {
    const db = setupTestDB();
    configDB = new ConfigDB(db);
    workspaceDB = new WorkspaceDB(db);
    store = new ConfigStore(testDbPath);
  });

  afterEach(() => {
    if (store) {
      store.close();
    }
    if (existsSync(testDbPath)) {
      unlinkSync(testDbPath);
    }
  });

  it('应该完整演示配置创建、查询和构建流程', async () => {
    // 1. 创建配置
    configDB.create({
      id: 'test-provider',
      name: 'test-config',
      display_name: 'Test Configuration',
      website: 'https://example.com',
      auth_token: 'test-token-123',
      base_url: 'https://api.example.com',
      haiku_model: 'haiku-1',
      opus_model: 'opus-1',
      sonnet_model: 'sonnet-1',
      reasoning_model: 'reasoning-1',
      default_model: 'default-1'
    });

    // 2. 设置为默认
    configDB.setDefault('test-config');

    // 3. 通过 ConfigStore 查询
    const defaultConfig = await store.getDefault();
    assert.equal(defaultConfig, 'test-config');

    // 4. 获取完整配置
    const fullConfig = await store.get('test-config');

    assert.equal(fullConfig.model, 'default-1');
    assert.equal(fullConfig.env.ANTHROPIC_AUTH_TOKEN, 'test-token-123');
    assert.equal(fullConfig.env.ANTHROPIC_BASE_URL, 'https://api.example.com');
    assert.ok(fullConfig.hooks);
    assert.ok(fullConfig.permissions);
  });

  it('应该演示工作区与配置的关联', () => {
    // 1. 创建配置
    configDB.create({
      name: 'workspace-config',
      display_name: 'Workspace Config',
      auth_token: 'token',
      base_url: 'url',
      default_model: 'model'
    });

    // 2. 创建关联的工作区
    workspaceDB.create({
      id: 'test-workspace-id',
      name: 'My Project',
      path: 'D:/my-project',
      shell: 'powershell',
      description: 'Test project',
      config_name: 'workspace-config',
      is_active: 1
    });

    // 3. 验证关联
    const workspace = workspaceDB.getById('test-workspace-id');
    assert.equal(workspace.config_name, 'workspace-config');

    // 4. 删除配置应将工作区的外键设为 NULL
    configDB.delete('workspace-config');

    const updatedWorkspace = workspaceDB.getById('test-workspace-id');
    assert.equal(updatedWorkspace.config_name, null);
  });

  it('应该验证多个配置的默认切换', async () => {
    // 创建多个配置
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

    // 设置 config1 为默认
    await store.setDefault('config1');
    let def = await store.getDefault();
    assert.equal(def, 'config1');

    // 切换到 config2
    await store.setDefault('config2');
    def = await store.getDefault();
    assert.equal(def, 'config2');
  });

  it('应该验证 ConfigBuilder 的配置验证', () => {
    const validConfig = {
      auth_token: 'token',
      base_url: 'https://api.example.com',
      default_model: 'model'
    };

    const result = ConfigBuilder.validateConfig(validConfig);
    assert.equal(result.valid, true);
    assert.equal(result.errors.length, 0);

    // 缺少必填字段
    const invalidConfig = {
      auth_token: 'token'
    };

    const invalidResult = ConfigBuilder.validateConfig(invalidConfig);
    assert.equal(invalidResult.valid, false);
    assert.ok(invalidResult.errors.length > 0);
  });
});
