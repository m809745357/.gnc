const request = require('supertest');
const app = require('../src/index');
const fs = require('fs').promises;
const path = require('path');

const CONFIGS_DIR = path.join(process.env.HOME || process.env.USERPROFILE, '.gnc/configs');

describe('Config API - GET /api/configs', () => {
  test('返回配置列表数组', async () => {
    const res = await request(app).get('/api/configs');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  test('每个配置包含 name、model、isDefault 字段', async () => {
    const res = await request(app).get('/api/configs');
    if (res.body.length > 0) {
      expect(res.body[0]).toHaveProperty('name');
      expect(res.body[0]).toHaveProperty('model');
      expect(res.body[0]).toHaveProperty('isDefault');
    }
  });
});

describe('Config API - GET /api/configs/:name', () => {
  test('返回配置详情', async () => {
    const res = await request(app).get('/api/configs/glm-pro');
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('model');
  });

  test('无效名称返回 400', async () => {
    const res = await request(app).get('/api/configs/invalid name!');
    expect(res.status).toBe(400);
  });

  test('不存在的配置返回 404', async () => {
    const res = await request(app).get('/api/configs/nonexistent');
    expect(res.status).toBe(404);
  });
});

describe('Config API - POST /api/configs', () => {
  const TEST_CREATE_NAME = 'test-tdd-create';

  afterAll(async () => {
    try {
      await fs.unlink(path.join(CONFIGS_DIR, `${TEST_CREATE_NAME}.json`));
    } catch {}
  });

  test('创建新配置成功', async () => {
    const res = await request(app)
      .post('/api/configs')
      .send({ name: TEST_CREATE_NAME });
    expect(res.status).toBe(201);
    expect(res.body.name).toBe(TEST_CREATE_NAME);
    expect(res.body.content).toHaveProperty('model');
  });

  test('空名称返回 400', async () => {
    const res = await request(app)
      .post('/api/configs')
      .send({ name: '' });
    expect(res.status).toBe(400);
  });

  test('无效名称返回 400', async () => {
    const res = await request(app)
      .post('/api/configs')
      .send({ name: 'invalid name!' });
    expect(res.status).toBe(400);
  });

  test('名称过长返回 400', async () => {
    const longName = 'a'.repeat(51);
    const res = await request(app)
      .post('/api/configs')
      .send({ name: longName });
    expect(res.status).toBe(400);
  });

  test('重复配置名返回 409', async () => {
    await request(app).post('/api/configs').send({ name: TEST_CREATE_NAME });
    const res = await request(app)
      .post('/api/configs')
      .send({ name: TEST_CREATE_NAME });
    expect(res.status).toBe(409);
  });
});

describe('Config API - PUT /api/configs/:name', () => {
  const TEST_UPDATE_NAME = 'test-tdd-update';

  beforeEach(async () => {
    await request(app).post('/api/configs').send({ name: TEST_UPDATE_NAME });
  });

  afterAll(async () => {
    try {
      await fs.unlink(path.join(CONFIGS_DIR, `${TEST_UPDATE_NAME}.json`));
    } catch {}
  });

  test('更新配置成功', async () => {
    const res = await request(app)
      .put(`/api/configs/${TEST_UPDATE_NAME}`)
      .send({ model: 'test-updated', env: {} });
    expect(res.status).toBe(200);
    expect(res.body.model).toBe('test-updated');
  });

  test('无效名称返回 400', async () => {
    const res = await request(app)
      .put('/api/configs/invalid name!')
      .send({ model: 'test' });
    expect(res.status).toBe(400);
  });

  test('空内容返回 400', async () => {
    const res = await request(app)
      .put(`/api/configs/${TEST_UPDATE_NAME}`)
      .send(null);
    expect(res.status).toBe(400);
  });

  test('不存在的配置返回 404', async () => {
    const res = await request(app)
      .put('/api/configs/nonexistent')
      .send({ model: 'test' });
    expect(res.status).toBe(404);
  });
});

describe('Config API - DELETE /api/configs/:name', () => {
  const TEST_DELETE_NAME = 'test-tdd-delete';

  beforeEach(async () => {
    await request(app).post('/api/configs').send({ name: TEST_DELETE_NAME });
  });

  afterAll(async () => {
    try {
      await fs.unlink(path.join(CONFIGS_DIR, `${TEST_DELETE_NAME}.json`));
    } catch {}
  });

  test('删除配置成功', async () => {
    const res = await request(app).delete(`/api/configs/${TEST_DELETE_NAME}`);
    expect(res.status).toBe(204);
    expect(res.text).toBe('');

    const getRes = await request(app).get(`/api/configs/${TEST_DELETE_NAME}`);
    expect(getRes.status).toBe(404);
  });

  test('无效名称返回 400', async () => {
    const res = await request(app).delete('/api/configs/invalid name!');
    expect(res.status).toBe(400);
  });

  test('不存在的配置返回 404', async () => {
    const res = await request(app).delete('/api/configs/nonexistent');
    expect(res.status).toBe(404);
  });
});

describe('Config API - /api/default', () => {
  test('获取默认配置成功', async () => {
    const res = await request(app).get('/api/default');
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('name');
  });

  test('设置默认配置成功', async () => {
    const res = await request(app)
      .put('/api/default')
      .send({ name: 'glm-pro' });
    expect(res.status).toBe(200);
    expect(res.body.name).toBe('glm-pro');
  });

  test('设置默认配置空名称返回 400', async () => {
    const res = await request(app)
      .put('/api/default')
      .send({ name: '' });
    expect(res.status).toBe(400);
  });

  test('设置默认配置无效名称返回 400', async () => {
    const res = await request(app)
      .put('/api/default')
      .send({ name: 'invalid name!' });
    expect(res.status).toBe(400);
  });

  test('设置不存在的配置返回 404', async () => {
    const res = await request(app)
      .put('/api/default')
      .send({ name: 'nonexistent-config-xyz' });
    expect(res.status).toBe(404);
  });
});