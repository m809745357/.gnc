// cli/src/tests/proxy-mock.test.mjs
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { ProxyMock } from '../services/proxy-mock.mjs';

describe('ProxyMock', () => {
  test('should generate Anthropic message response', async () => {
    const mock = new ProxyMock({ enabled: true, latencyMs: 0 });

    const req = {
      body: { model: 'claude-3-opus', max_tokens: 100 }
    };

    const response = await mock.generateResponse(req, 'https://api.anthropic.com/v1/messages');

    assert.ok(response);
    assert.strictEqual(response.type, 'message');
    assert.strictEqual(response.role, 'assistant');
    assert.ok(response.content);
    assert.ok(response.usage);
  });

  test('should generate OpenAI chat completion response', async () => {
    const mock = new ProxyMock({ enabled: true, latencyMs: 0 });

    const req = {
      body: { model: 'gpt-4', messages: [] }
    };

    const response = await mock.generateResponse(req, 'https://api.openai.com/v1/chat/completions');

    assert.ok(response);
    assert.strictEqual(response.object, 'chat.completion');
    assert.ok(response.choices);
    assert.ok(response.choices[0].message);
  });

  test('should generate error response', async () => {
    const mock = new ProxyMock({ enabled: true, latencyMs: 0 });

    const error = await mock.generateErrorResponse('rate_limit');

    assert.ok(error.error);
    assert.strictEqual(error.error.type, 'rate_limit_error');
  });

  test('should return null when disabled', async () => {
    const mock = new ProxyMock({ enabled: false });

    const response = await mock.generateResponse({}, 'https://api.example.com');

    assert.strictEqual(response, null);
  });
});
