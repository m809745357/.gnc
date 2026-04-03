/**
 * Proxy Log Parser
 * 解析代理日志，提取各种 API 格式的 token 使用情况
 */

const express = require('express');
const router = express.Router();
const { getPool } = require('../db/pool');

/**
 * Token 提取规则配置
 * 支持多种 API 格式
 */
const TOKEN_EXTRACTION_RULES = [
  // Anthropic Claude API
  {
    name: 'Anthropic',
    match: (data) => {
      const url = data.url || '';
      return url.includes('api.anthropic.com') ||
             (data.response_body && data.response_body.includes('anthropic'));
    },
    extract: (data) => {
      try {
        const response = JSON.parse(data.response_body);
        if (response.usage) {
          return {
            input_tokens: response.usage.input_tokens,
            output_tokens: response.usage.output_tokens,
            total_tokens: response.usage.input_tokens + response.usage.output_tokens,
            model: response.model
          };
        }
      } catch (e) {}
      return null;
    }
  },

  // OpenAI Chat Completions API
  {
    name: 'OpenAI',
    match: (data) => {
      const url = data.url || '';
      return url.includes('api.openai.com') ||
             url.includes('/v1/chat/completions') ||
             (data.request_body && data.request_body.includes('gpt'));
    },
    extract: (data) => {
      try {
        const response = JSON.parse(data.response_body);
        if (response.usage) {
          return {
            input_tokens: response.usage.prompt_tokens,
            output_tokens: response.usage.completion_tokens,
            total_tokens: response.usage.total_tokens,
            model: response.model
          };
        }
      } catch (e) {}
      return null;
    }
  },

  // 通用的 usage 字段格式
  {
    name: 'Generic Usage',
    match: () => true, // 兜底规则
    extract: (data) => {
      try {
        const response = JSON.parse(data.response_body);

        // 尝试各种可能的字段名
        const inputTokens =
          response.usage?.input_tokens ||
          response.usage?.prompt_tokens ||
          response.usage?.promptTokens ||
          response.input_tokens ||
          response.prompt_tokens;

        const outputTokens =
          response.usage?.output_tokens ||
          response.usage?.completion_tokens ||
          response.usage?.completionTokens ||
          response.output_tokens ||
          response.completion_tokens;

        if (inputTokens || outputTokens) {
          return {
            input_tokens: inputTokens || 0,
            output_tokens: outputTokens || 0,
            total_tokens: (inputTokens || 0) + (outputTokens || 0),
            model: response.model || 'unknown'
          };
        }
      } catch (e) {}
      return null;
    }
  }
];

/**
 * POST /api/proxy/log
 * 接收代理日志，解析并记录 token 使用
 */
router.post('/proxy/log', async (req, res) => {
  try {
    const logEntry = req.body;

    // Debug: 打印响应体前500字符
    if (logEntry.response_body) {
      console.log('[Proxy] Response body preview:', logEntry.response_body.substring(0, 500));
    }

    // 解析 token 使用
    let tokenData = null;

    for (const rule of TOKEN_EXTRACTION_RULES) {
      if (rule.match(logEntry)) {
        tokenData = rule.extract(logEntry);
        if (tokenData) {
          console.log(`[Proxy] Matched rule: ${rule.name}`);
          break;
        }
      }
    }

    // 如果提取到 token 数据，记录到数据库
    if (tokenData && (tokenData.input_tokens > 0 || tokenData.output_tokens > 0)) {
      const pool = getPool();

      await pool.execute(
        `INSERT INTO token_usage (
          workspace_id, config_name, model_name, session_id,
          input_tokens, output_tokens, total_tokens,
          event_type
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          logEntry.metadata?.workspace_id || 'unknown',
          logEntry.metadata?.gnc_config || 'default',
          tokenData.model,
          logEntry.metadata?.session_id || null,
          tokenData.input_tokens,
          tokenData.output_tokens,
          tokenData.total_tokens,
          'api_call'
        ]
      );

      console.log(`[Proxy] Recorded: ${tokenData.input_tokens} in, ${tokenData.output_tokens} out`);
    }

    res.json({ success: true });
  } catch (error) {
    console.error('[Proxy] Log processing error:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/proxy/rules
 * 获取当前的提取规则
 */
router.get('/proxy/rules', (req, res) => {
  const rules = TOKEN_EXTRACTION_RULES.map(r => ({
    name: r.name,
    description: r.description || 'Token extraction rule'
  }));
  res.json(rules);
});

/**
 * POST /api/proxy/test
 * 测试解析规则
 */
router.post('/proxy/test', (req, res) => {
  const { response_body } = req.body;

  const results = TOKEN_EXTRACTION_RULES.map(rule => {
    const testEntry = { response_body };
    return {
      name: rule.name,
      matched: rule.match(testEntry),
      extracted: rule.match(testEntry) ? rule.extract(testEntry) : null
    };
  });

  res.json(results);
});

module.exports = router;
