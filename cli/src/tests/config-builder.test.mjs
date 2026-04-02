// cli/src/tests/config-builder.test.mjs
import { describe, it } from 'node:test';
import { strict as assert } from 'node:assert';
import { ConfigBuilder } from '../services/config-builder.mjs';

describe('ConfigBuilder', () => {
  it('应该正确合并配置', () => {
    const dbConfig = {
      auth_token: 'test-token',
      base_url: 'https://api.test.com',
      haiku_model: 'haiku-1',
      opus_model: 'opus-1',
      sonnet_model: 'sonnet-1',
      reasoning_model: 'reasoning-1',
      default_model: 'test-model'
    };

    const config = ConfigBuilder.buildConfig(dbConfig);

    assert.equal(config.env.ANTHROPIC_AUTH_TOKEN, 'test-token');
    assert.equal(config.env.ANTHROPIC_BASE_URL, 'https://api.test.com');
    assert.equal(config.env.ANTHROPIC_DEFAULT_HAIKU_MODEL, 'haiku-1');
    assert.equal(config.env.ANTHROPIC_DEFAULT_OPUS_MODEL, 'opus-1');
    assert.equal(config.env.ANTHROPIC_DEFAULT_SONNET_MODEL, 'sonnet-1');
    assert.equal(config.env.ANTHROPIC_REASONING_MODEL, 'reasoning-1');
    assert.equal(config.env.ANTHROPIC_MODEL, 'test-model');
    assert.equal(config.model, 'test-model');
  });

  it('应该处理可选模型字段为空', () => {
    const dbConfig = {
      auth_token: 'token',
      base_url: 'url',
      default_model: 'model'
    };

    const config = ConfigBuilder.buildConfig(dbConfig);

    assert.equal(config.env.ANTHROPIC_DEFAULT_HAIKU_MODEL, '');
    assert.equal(config.env.ANTHROPIC_DEFAULT_OPUS_MODEL, '');
    assert.equal(config.env.ANTHROPIC_DEFAULT_SONNET_MODEL, '');
    assert.equal(config.env.ANTHROPIC_REASONING_MODEL, '');
  });

  it('应该验证配置完整性', () => {
    const valid = {
      auth_token: 'token',
      base_url: 'url',
      default_model: 'model'
    };

    const validResult = ConfigBuilder.validateConfig(valid);
    assert.equal(validResult.valid, true);
    assert.equal(validResult.errors.length, 0);

    const invalid = { auth_token: 'token' };
    const invalidResult = ConfigBuilder.validateConfig(invalid);
    assert.equal(invalidResult.valid, false);
    assert.ok(invalidResult.errors.length > 0);
    assert.ok(invalidResult.errors.includes('base_url is required'));
  });

  it('应该替换动态路径占位符', () => {
    const dbConfig = {
      auth_token: 'token',
      base_url: 'url',
      default_model: 'model'
    };

    const config = ConfigBuilder.buildConfig(dbConfig);

    assert.ok(config.hooks.Notification[0].hooks[0].command.includes('powershell'));
    assert.ok(config.hooks.Notification[0].hooks[0].command.includes('{{cwd}}'));
    assert.ok(config.hooks.Stop[0].hooks[0].command.includes('powershell'));
    assert.ok(config.statusLine.command.length > 0);
  });

  it('应该获取环境变量映射', () => {
    const dbConfig = {
      auth_token: 'token123',
      base_url: 'https://api.example.com',
      haiku_model: 'h-1',
      opus_model: 'o-1',
      sonnet_model: 's-1',
      reasoning_model: 'r-1',
      default_model: 'default'
    };

    const env = ConfigBuilder.getEnvVars(dbConfig);

    assert.equal(env.ANTHROPIC_AUTH_TOKEN, 'token123');
    assert.equal(env.ANTHROPIC_BASE_URL, 'https://api.example.com');
    assert.equal(env.ANTHROPIC_DEFAULT_HAIKU_MODEL, 'h-1');
    assert.equal(env.ANTHROPIC_DEFAULT_OPUS_MODEL, 'o-1');
    assert.equal(env.ANTHROPIC_DEFAULT_SONNET_MODEL, 's-1');
    assert.equal(env.ANTHROPIC_REASONING_MODEL, 'r-1');
    assert.equal(env.ANTHROPIC_MODEL, 'default');
  });
});
