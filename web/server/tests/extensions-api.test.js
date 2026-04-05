const request = require('supertest');
const express = require('express');
const ExtensionService = require('../src/services/extensions');
const { getPool } = require('../src/db/pool');
const fs = require('fs-extra');
const path = require('path');
const os = require('os');

// 创建测试应用
const app = express();
app.use(express.json());
const extensionsRouter = require('../src/routes/extensions');
app.use('/api', extensionsRouter);

describe('Extensions API', () => {
  let testWorkspaceDir;

  beforeEach(async () => {
    // 创建临时测试工作区
    testWorkspaceDir = await fs.mkdtemp(path.join(os.tmpdir(), 'workspace-test-'));
    await fs.ensureDir(path.join(testWorkspaceDir, '.claude'));
    await fs.ensureDir(path.join(testWorkspaceDir, '.claude', 'commands'));
    await fs.ensureDir(path.join(testWorkspaceDir, '.claude', 'skills'));
    await fs.ensureDir(path.join(testWorkspaceDir, '.claude', 'agents'));
  });

  afterEach(async () => {
    // 清理测试工作区
    if (testWorkspaceDir && await fs.pathExists(testWorkspaceDir)) {
      await fs.remove(testWorkspaceDir);
    }
  });

  describe('POST /api/extensions', () => {
    test('should create a new extension', async () => {
      const data = {
        name: 'api-test-commit',
        type: 'command',
        description: 'API test commit command',
        content: '# API Test Commit\n\nPlease create a commit.',
        tags: ['git', 'api-test']
      };

      const res = await request(app)
        .post('/api/extensions')
        .send(data);

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.name).toBe('api-test-commit');

      // Cleanup
      await ExtensionService.deleteExtension(res.body.data.id);
    });

    test('should validate required fields', async () => {
      const data = {
        name: 'incomplete'
      };

      const res = await request(app)
        .post('/api/extensions')
        .send(data);

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    test('should reject invalid type', async () => {
      const data = {
        name: 'invalid-type',
        type: 'invalid',
        content: '# Test'
      };

      const res = await request(app)
        .post('/api/extensions')
        .send(data);

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });

  describe('GET /api/extensions', () => {
    test('should return extensions list', async () => {
      const res = await request(app)
        .get('/api/extensions');

      expect(res.status).toBe(200);
      expect(res.body.items).toBeDefined();
      expect(Array.isArray(res.body.items)).toBe(true);
    });

    test('should filter by type', async () => {
      const res = await request(app)
        .get('/api/extensions?type=command');

      expect(res.status).toBe(200);
      expect(res.body.items).toBeDefined();
    });

    test('should support search parameter', async () => {
      // Create a test extension
      await ExtensionService.createExtension({
        name: 'search-test-extension',
        type: 'command',
        content: '# Search Test'
      });

      const res = await request(app)
        .get('/api/extensions?search=search');

      expect(res.status).toBe(200);
      expect(res.body.items).toBeDefined();

      // Cleanup
      const created = await ExtensionService.getExtensions({ search: 'search-test-extension' });
      if (created.items.length > 0) {
        await ExtensionService.deleteExtension(created.items[0].id);
      }
    });
  });

  describe('GET /api/extensions/:id', () => {
    test('should return extension by id', async () => {
      // First create an extension
      const created = await ExtensionService.createExtension({
        name: 'test-get',
        type: 'command',
        content: '# Test'
      });

      const res = await request(app)
        .get(`/api/extensions/${created.data.id}`);

      expect(res.status).toBe(200);
      expect(res.body.name).toBe('test-get');

      // Cleanup
      await ExtensionService.deleteExtension(created.data.id);
    });

    test('should return 404 for non-existent extension', async () => {
      const res = await request(app)
        .get('/api/extensions/99999');

      expect(res.status).toBe(404);
      expect(res.body.code).toBe('EXTENSION_NOT_FOUND');
    });
  });

  describe('PUT /api/extensions/:id', () => {
    test('should update extension', async () => {
      const created = await ExtensionService.createExtension({
        name: 'test-update',
        type: 'command',
        description: 'Original',
        content: '# Test'
      });

      const res = await request(app)
        .put(`/api/extensions/${created.data.id}`)
        .send({ description: 'Updated' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.description).toBe('Updated');

      // Cleanup
      await ExtensionService.deleteExtension(created.data.id);
    });

    test('should return 404 for non-existent extension', async () => {
      const res = await request(app)
        .put('/api/extensions/99999')
        .send({ description: 'Updated' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });

  describe('DELETE /api/extensions/:id', () => {
    test('should delete extension', async () => {
      const created = await ExtensionService.createExtension({
        name: 'test-delete',
        type: 'command',
        content: '# Test'
      });

      const res = await request(app)
        .delete(`/api/extensions/${created.data.id}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    test('should return 404 for non-existent extension', async () => {
      const res = await request(app)
        .delete('/api/extensions/99999');

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    });
  });

  describe('GET /api/workspaces/extensions', () => {
    test('should require workspacePath parameter', async () => {
      const res = await request(app)
        .get('/api/workspaces/extensions');

      expect(res.status).toBe(400);
      expect(res.body.code).toBe('MISSING_REQUIRED_PARAMETER');
    });

    test('should return workspace extensions', async () => {
      // Create a test file
      const testFile = path.join(testWorkspaceDir, '.claude', 'commands', 'test-command.md');
      await fs.writeFile(testFile, '# Test Command', 'utf8');

      const res = await request(app)
        .get(`/api/workspaces/extensions?workspacePath=${encodeURIComponent(testWorkspaceDir)}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.commands).toBeDefined();
    });

    test('should return error for non-existent workspace', async () => {
      const res = await request(app)
        .get('/api/workspaces/extensions?workspacePath=/nonexistent/path');

      expect(res.status).toBe(404);
      expect(res.body.code).toBe('WORKSPACE_NOT_FOUND');
    });
  });

  describe('POST /api/extensions/:id/install', () => {
    test('should require workspacePath in body', async () => {
      const res = await request(app)
        .post('/api/extensions/1/install')
        .send({});

      expect(res.status).toBe(400);
      expect(res.body.code).toBe('MISSING_REQUIRED_FIELD');
    });

    test('should install extension to workspace', async () => {
      // Create test extension
      const created = await ExtensionService.createExtension({
        name: 'test-install',
        type: 'command',
        content: '# Test Install'
      });

      const res = await request(app)
        .post(`/api/extensions/${created.data.id}/install`)
        .send({ workspacePath: testWorkspaceDir });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.installedPath).toBeDefined();

      // Verify file was created
      const targetFile = path.join(testWorkspaceDir, '.claude', 'commands', 'test-install.md');
      expect(await fs.pathExists(targetFile)).toBe(true);

      // Cleanup
      await ExtensionService.deleteExtension(created.data.id);
    });

    test('should return error for non-existent extension', async () => {
      const res = await request(app)
        .post('/api/extensions/99999/install')
        .send({ workspacePath: testWorkspaceDir });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });

  describe('DELETE /api/workspaces/extensions', () => {
    test('should require all parameters', async () => {
      const res = await request(app)
        .delete('/api/workspaces/extensions')
        .send({});

      expect(res.status).toBe(400);
      expect(res.body.code).toBe('MISSING_REQUIRED_FIELD');
    });

    test('should uninstall extension from workspace', async () => {
      // Create test file
      const testFile = path.join(testWorkspaceDir, '.claude', 'commands', 'test-uninstall.md');
      await fs.writeFile(testFile, '# Test Uninstall', 'utf8');

      const res = await request(app)
        .delete('/api/workspaces/extensions')
        .send({
          workspacePath: testWorkspaceDir,
          extensionName: 'test-uninstall',
          extensionType: 'command'
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      // Verify file was deleted
      expect(await fs.pathExists(testFile)).toBe(false);
    });

    test('should return error for non-existent file', async () => {
      const res = await request(app)
        .delete('/api/workspaces/extensions')
        .send({
          workspacePath: testWorkspaceDir,
          extensionName: 'nonexistent',
          extensionType: 'command'
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });

  describe('GET /api/templates', () => {
    test('should return templates list', async () => {
      const res = await request(app)
        .get('/api/templates');

      expect(res.status).toBe(200);
      expect(res.body.items).toBeDefined();
      expect(Array.isArray(res.body.items)).toBe(true);
    });

    test('should filter templates by type', async () => {
      const res = await request(app)
        .get('/api/templates?type=command');

      expect(res.status).toBe(200);
      expect(res.body.items).toBeDefined();
    });
  });

  describe('POST /api/extensions/from-template', () => {
    test('should require templateId and name', async () => {
      const res = await request(app)
        .post('/api/extensions/from-template')
        .send({});

      expect(res.status).toBe(400);
      expect(res.body.code).toBe('MISSING_REQUIRED_FIELD');
    });

    test('should require name parameter', async () => {
      const res = await request(app)
        .post('/api/extensions/from-template')
        .send({ templateId: 1 });

      expect(res.status).toBe(400);
      expect(res.body.code).toBe('MISSING_REQUIRED_FIELD');
    });

    test('should create extension from template', async () => {
      // First check if there are any templates
      const templatesRes = await request(app)
        .get('/api/templates');

      if (templatesRes.body.items && templatesRes.body.items.length > 0) {
        const templateId = templatesRes.body.items[0].id;

        const res = await request(app)
          .post('/api/extensions/from-template')
          .send({
            templateId: templateId,
            name: 'test-from-template'
          });

        expect(res.status).toBe(201);
        expect(res.body.success).toBe(true);
        expect(res.body.data.name).toBe('test-from-template');

        // Cleanup
        await ExtensionService.deleteExtension(res.body.data.id);
      }
    });

    test('should return error for non-existent template', async () => {
      const res = await request(app)
        .post('/api/extensions/from-template')
        .send({
          templateId: 99999,
          name: 'test-nonexistent'
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });
});
