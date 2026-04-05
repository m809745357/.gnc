const express = require('express');
const StatsService = require('../services/stats');
const { getWss } = require('../utils/websocket');

const router = express.Router();

// GET /api/stats/summary - 获取汇总统计
router.get('/stats/summary', async (req, res) => {
  try {
    const { days, period } = req.query;
    const options = {
      days: days ? parseInt(days) : 30,
      period: period || 'daily'
    };

    const result = await StatsService.getSummary(options);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/stats/config/:configName - 获取特定配置的汇总
router.get('/stats/config/:configName', async (req, res) => {
  try {
    const { configName } = req.params;
    const { startDate, endDate } = req.query;

    const options = {};
    if (startDate) options.startDate = startDate;
    if (endDate) options.endDate = endDate;

    const result = await StatsService.getSummaryByConfig(configName, options);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/stats/trend - 获取趋势数据
router.get('/stats/trend', async (req, res) => {
  try {
    const { granularity, days } = req.query;
    const options = {
      granularity: granularity || 'daily',
      days: days ? parseInt(days) : 30
    };

    const result = await StatsService.getTrend(options);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/stats/records - 获取原始记录
router.get('/stats/records', async (req, res) => {
  try {
    const { limit, offset, sessionId, workspaceId, config_name, date } = req.query;
    const options = {
      limit: limit ? parseInt(limit) : 100,
      offset: offset ? parseInt(offset) : 0
    };

    if (sessionId) options.sessionId = sessionId;
    if (workspaceId) options.workspaceId = workspaceId;
    if (config_name) options.configName = config_name;
    if (date) options.date = date; // 支持按日期/小时过滤

    const result = await StatsService.getRecords(options);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST /api/stats/record - 记录 token 使用
router.post('/stats/record', async (req, res) => {
  try {
    const result = await StatsService.recordTokenUsage(req.body);

    if (result.success) {
      // WebSocket 广播 - 实时更新前端
      const { wss } = getWss();
      if (wss && wss.clients.size > 0) {
        const broadcast = {
          type: 'token-update',
          data: {
            session_id: req.body.session_id,
            workspace_id: req.body.workspace_id,
            config_name: req.body.config_name,
            model_name: req.body.model_name,
            tokens: {
              input: req.body.input_tokens,
              output: req.body.output_tokens,
              total: req.body.total_tokens
            },
            timestamp: new Date().toISOString()
          }
        };

        wss.clients.forEach(client => {
          if (client.readyState === 1) { // WebSocket.OPEN
            try {
              client.send(JSON.stringify(broadcast));
            } catch (err) {
              console.error('WebSocket broadcast error:', err);
            }
          }
        });
      }

      res.status(201).json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
