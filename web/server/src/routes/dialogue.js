/**
 * Dialogue Statistics API Routes
 * 对话统计 API 路由
 */

const express = require('express');
const router = express.Router();
const dialogueDB = require('../services/dialogueDB');
const textAnalysis = require('../services/textAnalysis');

/**
 * GET /api/dialogue/stats
 * 获取统计概览
 */
router.get('/dialogue/stats', async (req, res) => {
  try {
    const stats = await dialogueDB.getStatsOverview();
    res.json({
      success: true,
      data: stats
    });
  } catch (error) {
    console.error('Error fetching stats:', error.message);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * GET /api/dialogue/trend
 * 获取趋势数据
 * Query params:
 *   - start: 开始日期 (YYYY-MM-DD)
 *   - end: 结束日期 (YYYY-MM-DD)
 */
router.get('/dialogue/trend', async (req, res) => {
  try {
    const { start, end } = req.query;

    if (!start || !end) {
      return res.status(400).json({
        success: false,
        error: 'Missing required parameters: start and end'
      });
    }

    const trend = await dialogueDB.getDailyTrend(start, end);

    res.json({
      success: true,
      data: trend
    });
  } catch (error) {
    console.error('Error fetching trend:', error.message);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * GET /api/dialogue/words
 * 获取词频统计
 * Query params:
 *   - limit: 返回数量限制 (默认 50)
 *   - start: 开始日期 (可选)
 *   - end: 结束日期 (可选)
 */
router.get('/dialogue/words', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 50;
    const { start, end } = req.query;

    const words = await dialogueDB.getTopWords(limit, start, end);

    res.json({
      success: true,
      data: words
    });
  } catch (error) {
    console.error('Error fetching words:', error.message);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * GET /api/dialogue/keywords
 * 获取关键词统计
 * Query params:
 *   - limit: 返回数量限制 (默认 50)
 */
router.get('/dialogue/keywords', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 50;

    const keywords = await dialogueDB.getTopKeywords(limit);

    res.json({
      success: true,
      data: keywords
    });
  } catch (error) {
    console.error('Error fetching keywords:', error.message);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * GET /api/dialogue/commands
 * 获取指令统计
 * Query params:
 *   - limit: 返回数量限制 (默认 20)
 *   - start: 开始日期 (可选)
 *   - end: 结束日期 (可选)
 */
router.get('/dialogue/commands', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 20;
    const { start, end } = req.query;

    const commands = await dialogueDB.getTopCommands(limit, start, end);

    res.json({
      success: true,
      data: commands
    });
  } catch (error) {
    console.error('Error fetching commands:', error.message);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * POST /api/dialogue/dialogue
 * 记录对话
 * Body:
 *   - content: 对话内容
 *   - workspace: 工作区名称
 *   - workspace_id: 工作区 ID
 *   - session_id: 会话 ID
 *   - config_name: 配置名称
 */
router.post('/dialogue/dialogue', async (req, res) => {
  try {
    const { content, workspace, workspace_id, session_id, config_name } = req.body;

    if (!content) {
      return res.status(400).json({
        success: false,
        error: 'Missing required parameter: content'
      });
    }

    // 分析文本
    const analysis = textAnalysis.analyzeText(content);

    // 检查是否包含敏感数据
    if (analysis.sensitiveData.hasSensitiveData) {
      console.log('Sensitive data detected, skipping storage');
      return res.json({
        success: true,
        data: {
          message: 'Dialogue skipped due to sensitive data',
          sensitivePatterns: analysis.sensitiveData.matchedPatterns
        }
      });
    }

    // 插入对话记录
    const insertResult = await dialogueDB.insertDialogue({
      content: analysis.sensitiveData.filteredText,
      workspace,
      workspace_id,
      session_id,
      config_name
    });

    const dialogueId = insertResult.insertId;

    // 更新词频统计
    if (analysis.tokens.length > 0) {
      await dialogueDB.updateWordFrequency(analysis.tokens);
    }

    // 保存关键词
    if (analysis.keywords.length > 0) {
      await dialogueDB.saveKeywords(dialogueId, analysis.keywords);
    }

    // 更新指令统计
    if (analysis.command) {
      await dialogueDB.updateCommandStats(analysis.command.command, analysis.command.args);
    }

    res.json({
      success: true,
      data: {
        id: dialogueId,
        message: 'Dialogue recorded successfully'
      }
    });
  } catch (error) {
    console.error('Error recording dialogue:', error.message);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * GET /api/dialogue/dialogues
 * 获取对话记录列表
 * Query params:
 *   - workspace_id: 工作区 ID (可选)
 *   - session_id: 会话 ID (可选)
 *   - start_date: 开始日期 (可选)
 *   - end_date: 结束日期 (可选)
 *   - config_name: 配置名称 (可选)
 *   - limit: 返回数量限制 (可选)
 */
router.get('/dialogue/dialogues', async (req, res) => {
  try {
    const filters = {
      workspace_id: req.query.workspace_id,
      session_id: req.query.session_id,
      start_date: req.query.start_date,
      end_date: req.query.end_date,
      config_name: req.query.config_name,
      limit: req.query.limit ? parseInt(req.query.limit) : undefined
    };

    // 移除 undefined 值
    Object.keys(filters).forEach(key => {
      if (filters[key] === undefined) {
        delete filters[key];
      }
    });

    const dialogues = await dialogueDB.getAllDialogues(filters);

    res.json({
      success: true,
      data: dialogues
    });
  } catch (error) {
    console.error('Error fetching dialogues:', error.message);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * DELETE /api/dialogue/cleanup
 * 清理旧数据
 * Body:
 *   - days: 保留天数 (默认 90)
 */
router.delete('/dialogue/cleanup', async (req, res) => {
  try {
    const { days } = req.body;
    const retentionDays = parseInt(days) || 90;

    const result = await dialogueDB.deleteOldDialogues(retentionDays);

    res.json({
      success: true,
      data: {
        message: `Deleted dialogues older than ${retentionDays} days`,
        changes: result.affectedRows
      }
    });
  } catch (error) {
    console.error('Error cleaning up dialogues:', error.message);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

module.exports = router;
