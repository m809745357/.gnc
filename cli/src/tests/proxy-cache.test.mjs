// cli/src/tests/proxy-cache.test.mjs
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { ProxyCache } from '../services/proxy-cache.mjs';
import { ProxyDB } from '../services/proxy-db.mjs';

describe('ProxyCache', () => {
  let db;
  let cache;

  before(() => {
    db = new ProxyDB();
    cache = new ProxyCache(db, { enabled: true, ttl: 60, maxSize: 10 });
  });

  after(() => {
    db.close();
  });

  test('should cache GET request', async () => {
    const response = {
      statusCode: 200,
      headers: { 'content-type': 'application/json' },
      body: '{"result":"success"}'
    };

    await cache.set('GET', 'https://api.example.com/test', {}, null, response);

    const cached = await cache.get('GET', 'https://api.example.com/test', {}, null);

    assert.strictEqual(cached.statusCode, 200);
    assert.strictEqual(cached.body, '{"result":"success"}');
  });

  test('should not cache non-200 responses', async () => {
    const response = {
      statusCode: 404,
      headers: {},
      body: 'Not Found'
    };

    await cache.set('GET', 'https://api.example.com/notfound', {}, null, response);

    const cached = await cache.get('GET', 'https://api.example.com/notfound', {}, null);

    assert.strictEqual(cached, null);
  });

  test('should handle cache eviction when max size exceeded', async () => {
    const cacheSmall = new ProxyCache(db, { enabled: true, ttl: 60, maxSize: 2 });

    const response = { statusCode: 200, headers: {}, body: 'data' };

    await cacheSmall.set('GET', 'https://api.example.com/1', {}, null, response);
    await cacheSmall.set('GET', 'https://api.example.com/2', {}, null, response);
    await cacheSmall.set('GET', 'https://api.example.com/3', {}, null, response);

    const stats = await cacheSmall.getStats();
    assert.ok(stats.total <= 2);
  });

  test('should clear all cache', async () => {
    await cache.clear();

    const stats = await cache.getStats();
    assert.strictEqual(stats.total, 0);
  });
});
