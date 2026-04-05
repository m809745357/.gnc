const express = require('express');
const router = express.Router();

/**
 * 创建终端路由
 * @param {TerminalServer} terminalServer - TerminalServer 实例
 * @returns {express.Router}
 */
function createTerminalRoutes(terminalServer) {
  /**
   * POST /api/terminal/sessions
   * 创建新会话
   */
  router.post('/sessions', (req, res) => {
    try {
      const { name, shell, cols, rows } = req.body;

      const session = terminalServer.createSession({
        name,
        shell,
        cols,
        rows,
      });

      terminalServer.broadcastSessionCreated(session);

      res.status(201).json({
        sessionId: session.id,
        name: session.name,
        shell: session.shell,
      });
    } catch (error) {
      res.status(500).json({
        error: 'Failed to create session',
        message: error.message,
      });
    }
  });

  /**
   * GET /api/terminal/sessions
   * 获取所有会话列表
   */
  router.get('/sessions', (req, res) => {
    const sessions = terminalServer.getSessions();
    res.json(sessions);
  });

  /**
   * DELETE /api/terminal/sessions/:sessionId
   * 关闭指定会话
   */
  router.delete('/sessions/:sessionId', (req, res) => {
    const { sessionId } = req.params;
    console.log('[API] 关闭会话请求:', sessionId);

    const success = terminalServer.closeSession(sessionId);

    if (success) {
      console.log('[API] 会话关闭成功:', sessionId);
      res.json({ success: true });
    } else {
      console.log('[API] 会话不存在:', sessionId);
      res.status(404).json({
        error: 'Session not found',
        code: 'SESSION_NOT_FOUND',
      });
    }
  });

  /**
   * PUT /api/terminal/sessions/:sessionId/name
   * 重命名会话
   */
  router.put('/sessions/:sessionId/name', (req, res) => {
    const { sessionId } = req.params;
    const { name } = req.body;

    if (!name) {
      return res.status(400).json({
        error: 'Name is required',
        code: 'MISSING_NAME',
      });
    }

    const success = terminalServer.renameSession(sessionId, name);

    if (success) {
      res.json({ success: true });
    } else {
      res.status(404).json({
        error: 'Session not found',
        code: 'SESSION_NOT_FOUND',
      });
    }
  });

  return router;
}

module.exports = { createTerminalRoutes };
