const request = require('supertest');
const express = require('express');
const StatsService = require('../src/services/stats');
const { initDB, closeDB } = require('../src/db/sqlite');
const path = require('path');
const fs = require('fs');

// 创建测试应用
const app = express();
app.use(express.json());
const statsRouter = require('../src/routes/stats');
app.use('/api/stats', statsRouter);

describe('Stats API', () => {
  const testDbPath = path.join(__dirname, 'test-stats-api.db');

  beforeEach(async () => {
    await initDB(testDbPath);
  });

  afterEach(() => {
    closeDB();
    if (fs.existsSync(testDbPath)) {
      fs.unlinkSync(testDbPath);
    }
  });

  describe('POST /api/stats/record', () => {
    test('should record token usage', async () => {
      const data = {
        workspace_id: 'test-workspace',
        config_name: 'glm-pro',
        model_name: 'glm-4.7',
        input_tokens: 1500,
        output_tokens: 800,
        total_tokens: 2300,
        event_type: 'session_end'
      };

      const res = await request(app)
        .post('/api/stats/record')
        .send(data);

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.id).toBeDefined();
    });

    test('should validate required fields', async () => {
      const data = {
        config_name: 'glm-pro'
        // 缺少必需字段
      };

      const res = await request(app)
        .post('/api/stats/record')
        .send(data);

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });

  describe('GET /api/stats/config/:configName', () => {
    test('should get summary by config', async () => {
      // 先插入数据
      await StatsService.recordTokenUsage({
        workspace_id: 'test-workspace',
        config_name: 'glm-pro',
        model_name: 'glm-4.7',
        input_tokens: 1000,
        output_tokens: 500,
        total_tokens: 1500,
        event_type: 'session_end'
      });

      const res = await request(app)
        .get('/api/stats/config/glm-pro');

      expect(res.status).toBe(200);
      expect(res.body.config_name).toBe('glm-pro');
      expect(res.body.total).toBeDefined();
    });
  });

  describe('GET /api/stats/summary', () => {
    test('should get overall summary', async () => {
      const res = await request(app)
        .get('/api/stats/summary?days=30');

      expect(res.status).toBe(200);
      expect(res.body.summary).toBeDefined();
      expect(res.body.total).toBeDefined();
    });
  });

  describe('GET /api/stats/trend', () => {
    test('should get trend data', async () => {
      const res = await request(app)
        .get('/api/stats/trend?granularity=daily&days=7');

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });
  });

  describe('GET /api/stats/records', () => {
    test('should get records with default pagination', async () => {
      const res = await request(app)
        .get('/api/stats/records');

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });

    test('should support limit parameter', async () => {
      const res = await request(app)
        .get('/api/stats/records?limit=10');

      expect(res.status).toBe(200);
    });

    test('should support workspace filter', async () => {
      const res = await request(app)
        .get('/api/stats/records?workspaceId=test-workspace');

      expect(res.status).toBe(200);
    });
  });
});
