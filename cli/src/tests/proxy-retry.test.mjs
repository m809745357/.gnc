// cli/src/tests/proxy-retry.test.mjs
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { ProxyRetry } from '../services/proxy-retry.mjs';

describe('ProxyRetry', () => {
  test('should calculate exponential backoff with jitter', () => {
    const retry = new ProxyRetry({ backoffMs: 1000, maxBackoffMs: 60000 });

    const backoff1 = retry.calculateBackoff(0);
    const backoff2 = retry.calculateBackoff(1);
    const backoff3 = retry.calculateBackoff(2);

    assert.ok(backoff1 >= 700 && backoff1 <= 1300);
    assert.ok(backoff2 >= 1400 && backoff2 <= 2600);
    assert.ok(backoff3 >= 2800 && backoff3 <= 5200);
  });

  test('should not exceed max backoff', () => {
    const retry = new ProxyRetry({ backoffMs: 1000, maxBackoffMs: 5000 });

    const backoff = retry.calculateBackoff(10);
    assert.ok(backoff <= 5000);
  });

  test('should retry on retryable status codes', () => {
    const retry = new ProxyRetry({ maxRetries: 3 });

    assert.strictEqual(retry.shouldRetry(null, 429, 0), true);
    assert.strictEqual(retry.shouldRetry(null, 500, 0), true);
    assert.strictEqual(retry.shouldRetry(null, 200, 0), false);
  });

  test('should retry on network errors', () => {
    const retry = new ProxyRetry({ maxRetries: 3 });

    assert.strictEqual(retry.shouldRetry({ code: 'ECONNRESET' }, null, 0), true);
    assert.strictEqual(retry.shouldRetry({ code: 'ETIMEDOUT' }, null, 0), true);
    assert.strictEqual(retry.shouldRetry({ code: 'OTHER' }, null, 0), false);
  });

  test('should stop retrying after max retries', () => {
    const retry = new ProxyRetry({ maxRetries: 2 });

    assert.strictEqual(retry.shouldRetry(null, 500, 1), true);
    assert.strictEqual(retry.shouldRetry(null, 500, 2), false);
  });

  test('should execute with retry on failure', async () => {
    const retry = new ProxyRetry({ maxRetries: 2, backoffMs: 10 });
    let attempts = 0;

    const requestFn = () => {
      attempts++;
      if (attempts < 2) {
        const error = new Error('Temporary failure');
        error.statusCode = 500;
        throw error;
      }
      return { statusCode: 200, body: 'success' };
    };

    const result = await retry.execute(requestFn, 'test-id', null);
    assert.strictEqual(result.statusCode, 200);
    assert.strictEqual(attempts, 2);
  });
});
