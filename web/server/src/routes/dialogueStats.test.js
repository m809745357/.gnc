/**
 * Dialogue Stats API Routes Tests
 */

const request = require('supertest');
const express = require('express');
const { initDB, closeDB } = require('../db/sqlite');
const path = require('path');
const fs = require('fs');

// 创建测试应用
const app = express();
app.use(express.json());
const dialogueStatsRouter = require('./dialogueStats');
app.use('/api/dialogue-stats', dialogueStatsRouter);

describe('Dialogue Stats API', () => {
  const testDbPath = path.join(__dirname, '../../tests/test-dialogue-stats.db');

  beforeEach(async () => {
    await initDB(testDbPath);
  });

  afterEach(() => {
    closeDB();
    if (fs.existsSync(testDbPath)) {
      fs.unlinkSync(testDbPath);
    }
  });
  describe('GET /api/dialogue-stats/stats', () => {
    it('should return stats overview', async () => {
      const response = await request(app)
        .get('/api/dialogue-stats/stats')
        .expect('Content-Type', /json/);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('totalDialogues');
      expect(response.body.data).toHaveProperty('totalWords');
    });
  });

  describe('GET /api/dialogue-stats/trend', () => {
    it('should require start and end parameters', async () => {
      const response = await request(app)
        .get('/api/dialogue-stats/trend')
        .expect('Content-Type', /json/);

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });

    it('should return trend data with valid parameters', async () => {
      const response = await request(app)
        .get('/api/dialogue-stats/trend?start=2026-01-01&end=2026-12-31')
        .expect('Content-Type', /json/);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(Array.isArray(response.body.data)).toBe(true);
    });
  });

  describe('GET /api/dialogue-stats/words', () => {
    it('should return word frequency data', async () => {
      const response = await request(app)
        .get('/api/dialogue-stats/words')
        .expect('Content-Type', /json/);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(Array.isArray(response.body.data)).toBe(true);
    });
  });

  describe('GET /api/dialogue-stats/commands', () => {
    it('should return command statistics', async () => {
      const response = await request(app)
        .get('/api/dialogue-stats/commands')
        .expect('Content-Type', /json/);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(Array.isArray(response.body.data)).toBe(true);
    });
  });

  describe('POST /api/dialogue-stats/dialogue', () => {
    it('should require content parameter', async () => {
      const response = await request(app)
        .post('/api/dialogue-stats/dialogue')
        .send({})
        .expect('Content-Type', /json/);

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });

    it('should record dialogue successfully', async () => {
      const response = await request(app)
        .post('/api/dialogue-stats/dialogue')
        .send({
          content: '测试对话内容',
          workspace: 'test-workspace',
          workspace_id: 'ws-test-123',
          session_id: 'session-test-456'
        })
        .expect('Content-Type', /json/);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('id');
    });

    it('should filter sensitive data', async () => {
      const response = await request(app)
        .post('/api/dialogue-stats/dialogue')
        .send({
          content: 'my email is test@example.com',
          workspace: 'test-workspace'
        })
        .expect('Content-Type', /json/);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.message).toContain('sensitive data');
    });
  });
});
