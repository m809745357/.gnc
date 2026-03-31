// web/server/tests/workspace.test.js
const request = require('supertest');
const app = require('../src/index');

const WORKSPACES_DIR = process.env.HOME
  ? `${process.env.HOME}/.gnc/workspaces`
  : `${process.env.USERPROFILE}/.gnc/workspaces`;

describe('Workspace API - GET /api/workspaces', () => {
  test('返回空数组（无工作区）', async () => {
    const res = await request(app).get('/api/workspaces');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBe(0);
  });

  test('返回所有工作区列表', async () => {
    const res = await request(app).get('/api/workspaces');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  test('每个工作区包含必需字段', async () => {
    const res = await request(app).get('/api/workspaces');
    res.body.forEach(workspace => {
      expect(workspace).toHaveProperty('id');
      expect(workspace).toHaveProperty('name');
      expect(workspace).toHaveProperty('path');
      expect(workspace).toHaveProperty('shell');
      expect(workspace).toHaveProperty('createdAt');
      expect(workspace).toHaveProperty('updatedAt');
    });
  });
});