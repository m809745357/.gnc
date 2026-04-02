const request = require('supertest');
const express = require('express');
const { initDB, closeDB } = require('../src/db/sqlite');
const path = require('path');
const fs = require('fs');

// 创建测试应用
const app = express();
app.use(express.json());
const budgetRouter = require('../src/routes/budget');
app.use('/api/budgets', budgetRouter);

describe('Budget API', () => {
  const testDbPath = path.join(__dirname, 'test-budget-api.db');

  beforeEach(async () => {
    await initDB(testDbPath);
  });

  afterEach(() => {
    closeDB();
    if (fs.existsSync(testDbPath)) {
      fs.unlinkSync(testDbPath);
    }
  });

  describe('POST /api/budgets', () => {
    test('should create a new budget', async () => {
      const data = {
        config_name: 'glm-pro',
        period: 'daily',
        token_limit: 100000,
        cost_limit: 1.0
      };

      const res = await request(app)
        .post('/api/budgets')
        .send(data);

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.action).toBe('created');
    });

    test('should validate required fields', async () => {
      const data = {
        config_name: 'glm-pro'
      };

      const res = await request(app)
        .post('/api/budgets')
        .send(data);

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });

  describe('GET /api/budgets', () => {
    test('should get all budgets', async () => {
      // 先创建预算
      await request(app)
        .post('/api/budgets')
        .send({
          config_name: 'glm-pro',
          period: 'daily',
          token_limit: 100000
        });

      const res = await request(app)
        .get('/api/budgets');

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBeGreaterThan(0);
    });
  });

  describe('GET /api/budgets/:configName', () => {
    test('should get specific budget', async () => {
      await request(app)
        .post('/api/budgets')
        .send({
          config_name: 'glm-pro',
          period: 'daily',
          token_limit: 100000
        });

      const res = await request(app)
        .get('/api/budgets/glm-pro');

      expect(res.status).toBe(200);
      expect(res.body.config_name).toBe('glm-pro');
    });

    test('should return 404 for non-existent budget', async () => {
      const res = await request(app)
        .get('/api/budgets/non-existent');

      expect(res.status).toBe(404);
    });
  });

  describe('PUT /api/budgets/:configName', () => {
    test('should update budget', async () => {
      await request(app)
        .post('/api/budgets')
        .send({
          config_name: 'glm-pro',
          period: 'daily',
          token_limit: 100000
        });

      const res = await request(app)
        .put('/api/budgets/glm-pro')
        .send({
          token_limit: 200000
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.action).toBe('updated');
    });
  });

  describe('DELETE /api/budgets/:configName', () => {
    test('should delete budget', async () => {
      await request(app)
        .post('/api/budgets')
        .send({
          config_name: 'glm-pro',
          period: 'daily',
          token_limit: 100000
        });

      const res = await request(app)
        .delete('/api/budgets/glm-pro');

      expect(res.status).toBe(200);
    });
  });

  describe('GET /api/budgets/:configName/check', () => {
    test('should check budget status', async () => {
      await request(app)
        .post('/api/budgets')
        .send({
          config_name: 'glm-pro',
          period: 'daily',
          token_limit: 100000
        });

      const res = await request(app)
        .get('/api/budgets/glm-pro/check');

      expect(res.status).toBe(200);
      expect(res.body.has_budget).toBe(true);
    });

    test('should return no budget status when none exists', async () => {
      const res = await request(app)
        .get('/api/budgets/non-existent/check');

      expect(res.status).toBe(200);
      expect(res.body.has_budget).toBe(false);
    });
  });
});
