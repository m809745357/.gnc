const request = require('supertest');
const app = require('../src/index');
const fs = require('fs').promises;
const path = require('path');

const CONFIG_PATH = path.join(process.env.USERPROFILE || process.env.HOME, '.gnc', 'configs', 'notifications.json');

describe('Notification API', () => {
  beforeEach(async () => {
    // 确保配置文件存在
    try {
      await fs.access(CONFIG_PATH);
    } catch {
      await fs.mkdir(path.dirname(CONFIG_PATH), { recursive: true });
      await fs.writeFile(CONFIG_PATH, JSON.stringify({
        enabled: true,
        channels: {
          system: { enabled: true, priority: 1 },
          desktop: { enabled: true, priority: 2 },
          web: { enabled: true, priority: 3 }
        },
        hooks: {
          'user-prompt-submit': { enabled: true, sound: false },
          'tool-use-start': { enabled: true, sound: false },
          'tool-use-end': { enabled: true, sound: false },
          'notification': { enabled: true, sound: true },
          'stop': { enabled: true, sound: true }
        },
        soundEnabled: true,
        soundFile: 'default'
      }, null, 2));
    }
  });

  test('POST /api/notifications 应接收通知', async () => {
    const res = await request(app)
      .post('/api/notifications')
      .send({
        type: 'stop',
        workspace: 'test-workspace',
        message: '任务完成'
      });
    expect(res.status).toBe(200);
    expect(res.body.status).toBeDefined();
  });

  test('POST /api/notifications 应拒绝缺少参数的请求', async () => {
    const res = await request(app)
      .post('/api/notifications')
      .send({ type: 'stop' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('MISSING_PARAMS');
  });

  test('GET /api/notifications/settings 应返回配置', async () => {
    const res = await request(app).get('/api/notifications/settings');
    expect(res.status).toBe(200);
    expect(res.body.enabled).toBeDefined();
  });

  test('PUT /api/notifications/settings 应更新配置', async () => {
    const res = await request(app)
      .put('/api/notifications/settings')
      .send({ enabled: false });
    expect(res.status).toBe(200);
    expect(res.body.enabled).toBe(false);
  });

  test('GET /api/notifications/status 应返回 WebSocket 状态', async () => {
    const res = await request(app).get('/api/notifications/status');
    expect(res.status).toBe(200);
    expect(res.body.websocket).toBeDefined();
  });
});