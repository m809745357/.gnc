// cli/src/tests/proxy-rate-limit.test.mjs
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { SlidingWindowRateLimiter } from '../services/proxy-rate-limit.mjs';
import { ProxyDB } from '../services/proxy-db.mjs';

describe('SlidingWindowRateLimiter', () => {
  let db;
  let limiter;

  before(() => {
    db = new ProxyDB();
    limiter = new SlidingWindowRateLimiter(db, { requestsPerMinute: 5, burst: 2 });
  });

  after(() => {
    db.close();
  });

  test('should allow requests within limit', async () => {
    const result = await limiter.checkLimit('test-client-1');
    assert.strictEqual(result.allowed, true);
  });

  test('should reject requests exceeding limit', async () => {
    const key = 'test-client-2';

    for (let i = 0; i < 5; i++) {
      await limiter.checkLimit(key);
    }

    const result = await limiter.checkLimit(key);
    assert.strictEqual(result.allowed, false);
    assert.ok(result.retryAfter);
  });

  test('should reset rate limit', async () => {
    const key = 'test-client-3';

    await limiter.checkLimit(key);
    await limiter.reset(key);

    const status = await limiter.getStatus(key);
    assert.strictEqual(status.used, 0);
  });

  test('should provide status', async () => {
    await limiter.checkLimit('test-client-4');

    const status = await limiter.getStatus('test-client-4');
    assert.ok(status.used >= 0);
    assert.ok(status.remaining >= 0);
  });
});
