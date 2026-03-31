// web/server/src/routes/workspace.js
const express = require('express');
const fs = require('fs').promises;
const path = require('path');

const router = express.Router();

const WORKSPACES_DIR = process.env.HOME
  ? `${process.env.HOME}/.gnc/workspaces`
  : `${process.env.USERPROFILE}/.gnc/workspaces`;

// GET /api/workspaces - 获取所有工作区
router.get('/workspaces', async (req, res) => {
  try {
    // 确保目录存在
    await fs.mkdir(WORKSPACES_DIR, { recursive: true });

    const files = await fs.readdir(WORKSPACES_DIR);
    const jsonFiles = files.filter(f => f.endsWith('.json'));

    const workspaces = await Promise.all(
      jsonFiles.map(async (file) => {
        const filePath = path.join(WORKSPACES_DIR, file);
        try {
          const content = JSON.parse(await fs.readFile(filePath, 'utf8'));
          return content;
        } catch (error) {
          console.error(`Failed to read workspace file ${file}:`, error);
          return null;
        }
      })
    );

    // 过滤掉解析失败的文件
    const validWorkspaces = workspaces.filter(w => w !== null);

    res.json(validWorkspaces);
  } catch (err) {
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: '无法读取工作区列表',
        details: { error: err.message }
      }
    });
  }
});

module.exports = router;