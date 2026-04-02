// cli/src/tests/proxy-server.test.mjs
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { ProxyServer } from '../services/proxy-server.mjs';

describe('ProxyServer Integration', () => {
  let server;

  before(async () => {
    const config = {
      enabled: true,
      port: 3456,
      mode: 'standalone',
      cache: { enabled: true, ttl: 60, maxSize: 10 },
      rateLimit: { enabled: true, requestsPerMinute: 60, burst: 10 },
      retry: { enabled: false, maxRetries: 0 },
      mock: { enabled: true, latencyMs: 0 },
      logging: { enabled: false },
      timeout: 5000
    };

    server = new ProxyServer(config, 'test-config');
    await server.start();
  });

  after(async () => {
    await server.stop();
  });

  test('should start and listen on port', async () => {
    assert.ok(server.server);
    assert.strictEqual(server.server.listening, true);
  });

  test('should respond to health check', async () => {
    const response = await fetch('http://localhost:3456/health');
    const data = await response.json();

    assert.strictEqual(response.status, 200);
    assert.strictEqual(data.status, 'ok');
  });

  test('should return mock response in mock mode', async () => {
    const response = await fetch('http://localhost:3456/https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: 'claude-3-opus', max_tokens: 10 })
    });

    const data = await response.json();

    assert.strictEqual(response.status, 200);
    assert.strictEqual(data.type, 'message');
  });

  test('should collect metrics', () => {
    const stats = server.metrics.getStats();

    assert.ok(stats.uptime > 0);
    assert.ok(stats.requests);
    assert.strictEqual(typeof stats.requests.total, 'number');
  });
});
