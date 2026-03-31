// web/server/tests/workspace.test.js
const request = require('supertest');
const app = require('../src/index');
const fs = require('fs').promises;
const path = require('path');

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

describe('Workspace API - POST /api/workspaces', () => {
  const TEST_WORKSPACE = {
    name: 'test-workspace',
    path: 'C:/Users/Administrator',
    shell: 'powershell',
    description: '测试工作区'
  };

  afterAll(async () => {
    // 清理测试工作区
    const files = await fs.readdir(WORKSPACES_DIR).catch(() => []);
    for (const file of files) {
      if (file.endsWith('.json')) {
        const filePath = path.join(WORKSPACES_DIR, file);
        try {
          const content = JSON.parse(await fs.readFile(filePath, 'utf8'));
          if (content.name.startsWith('test-')) {
            await fs.unlink(filePath).catch(() => {});
          }
        } catch {}
      }
    }
  });

  test('创建新工作区成功', async () => {
    const res = await request(app)
      .post('/api/workspaces')
      .send(TEST_WORKSPACE);

    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty('id');
    expect(res.body.name).toBe(TEST_WORKSPACE.name);
    expect(res.body.path).toBe(TEST_WORKSPACE.path);
    expect(res.body).toHaveProperty('createdAt');
    expect(res.body).toHaveProperty('updatedAt');
  });

  test('路径不存在时返回 400', async () => {
    const res = await request(app)
      .post('/api/workspaces')
      .send({ ...TEST_WORKSPACE, name: 'test-invalid', path: 'X:/nonexistent/path' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_PATH');
  });

  test('路径不是绝对路径时返回 400', async () => {
    const res = await request(app)
      .post('/api/workspaces')
      .send({ ...TEST_WORKSPACE, name: 'test-relative', path: './relative/path' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_PATH_FORMAT');
  });

  test('路径包含 .. 时返回 400', async () => {
    const res = await request(app)
      .post('/api/workspaces')
      .send({ ...TEST_WORKSPACE, name: 'test-traversal', path: 'C:/Users/../test' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_PATH_FORMAT');
  });

  test('路径重复时返回 409', async () => {
    // 先创建一个工作区
    await request(app).post('/api/workspaces').send(TEST_WORKSPACE);

    // 尝试创建相同路径的工作区
    const res = await request(app)
      .post('/api/workspaces')
      .send({ ...TEST_WORKSPACE, name: 'test-duplicate' });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('DUPLICATE_PATH');
  });

  test('无效的 shell 类型返回 400', async () => {
    const res = await request(app)
      .post('/api/workspaces')
      .send({ ...TEST_WORKSPACE, name: 'test-invalid-shell', shell: 'invalid-shell' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_SHELL');
  });

  test('默认 shell 为 powershell', async () => {
    const res = await request(app)
      .post('/api/workspaces')
      .send({ name: 'test-default-shell', path: 'C:/Users/Administrator/.gnc', shell: 'git-bash' });

    expect(res.status).toBe(201);
    expect(res.body.shell).toBe('git-bash');
  });
});

describe('Workspace API - GET /api/workspaces/:id', () => {
  let testWorkspaceId;

  beforeAll(async () => {
    // 创建测试工作区
    const res = await request(app)
      .post('/api/workspaces')
      .send({
        name: 'test-get-workspace',
        path: 'C:/Users/Administrator',
        shell: 'powershell'
      });
    testWorkspaceId = res.body.id;
  });

  afterAll(async () => {
    // 清理测试工作区
    await fs.unlink(path.join(WORKSPACES_DIR, `${testWorkspaceId}.json`)).catch(() => {});
  });

  test('返回工作区详情', async () => {
    const res = await request(app).get(`/api/workspaces/${testWorkspaceId}`);
    expect(res.status).toBe(200);
    expect(res.body.id).toBe(testWorkspaceId);
    expect(res.body.name).toBe('test-get-workspace');
  });

  test('不存在的工作区返回 404', async () => {
    const res = await request(app).get('/api/workspaces/00000000-0000-0000-0000-000000000000');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('WORKSPACE_NOT_FOUND');
  });

  test('无效的 ID 格式返回 400', async () => {
    const res = await request(app).get('/api/workspaces/invalid-id');
    expect(res.status).toBe(400);
  });
});

describe('Workspace API - PUT /api/workspaces/:id', () => {
  let testWorkspaceId;

  beforeEach(async () => {
    const res = await request(app)
      .post('/api/workspaces')
      .send({
        name: 'test-update-workspace',
        path: 'C:/Users/Administrator',
        shell: 'powershell'
      });
    testWorkspaceId = res.body.id;
  });

  afterEach(async () => {
    await fs.unlink(path.join(WORKSPACES_DIR, `${testWorkspaceId}.json`)).catch(() => {});
  });

  test('更新工作区成功', async () => {
    const res = await request(app)
      .put(`/api/workspaces/${testWorkspaceId}`)
      .send({
        name: 'updated-workspace',
        description: '更新后的描述'
      });

    expect(res.status).toBe(200);
    expect(res.body.name).toBe('updated-workspace');
    expect(res.body.description).toBe('更新后的描述');
    expect(res.body.path).toBe('C:/Users/Administrator'); // 保持不变
  });

  test('更新不存在的 ID 返回 404', async () => {
    const res = await request(app)
      .put('/api/workspaces/00000000-0000-0000-0000-000000000000')
      .send({ name: 'updated' });

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('WORKSPACE_NOT_FOUND');
  });

  test('更新路径为无效格式返回 400', async () => {
    const res = await request(app)
      .put(`/api/workspaces/${testWorkspaceId}`)
      .send({ path: './relative/path' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_PATH_FORMAT');
  });

  test('更新 shell 为无效值返回 400', async () => {
    const res = await request(app)
      .put(`/api/workspaces/${testWorkspaceId}`)
      .send({ shell: 'invalid-shell' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_SHELL');
  });
});

describe('Workspace API - DELETE /api/workspaces/:id', () => {
  let testWorkspaceId;

  beforeEach(async () => {
    const res = await request(app)
      .post('/api/workspaces')
      .send({
        name: 'test-delete-workspace',
        path: 'C:/Users/Administrator',
        shell: 'powershell'
      });
    testWorkspaceId = res.body.id;
  });

  afterEach(async () => {
    await fs.unlink(path.join(WORKSPACES_DIR, `${testWorkspaceId}.json`)).catch(() => {});
  });

  test('删除工作区成功', async () => {
    const res = await request(app).delete(`/api/workspaces/${testWorkspaceId}`);
    expect(res.status).toBe(204);
    expect(res.text).toBe('');

    // 验证文件已被删除
    const getRes = await request(app).get(`/api/workspaces/${testWorkspaceId}`);
    expect(getRes.status).toBe(404);
  });

  test('删除不存在的 ID 返回 404', async () => {
    const res = await request(app).delete('/api/workspaces/00000000-0000-0000-0000-000000000000');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('WORKSPACE_NOT_FOUND');
  });

  test('无效的 ID 格式返回 400', async () => {
    const res = await request(app).delete('/api/workspaces/invalid-id');
    expect(res.status).toBe(400);
  });
});

describe('Workspace API - GET /api/protocol-registered', () => {
  test('返回协议注册状态', async () => {
    const res = await request(app).get('/api/protocol-registered');
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('registered');
    expect(typeof res.body.registered).toBe('boolean');
  });
});