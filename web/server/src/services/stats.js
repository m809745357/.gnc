const db = require('../db/mysql');
const { format, startOfDay, startOfWeek, startOfMonth } = require('date-fns');

// log 函数
function log(level, message, data = {}) {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] [${level}] ${message}`, data);
}

/**
 * 记录 token 使用数据
 * @param {object} data - token 使用数据
 * @returns {object} 结果对象
 */
async function recordTokenUsage(data) {
  // 验证必需字段
  const required = ['workspace_id', 'config_name', 'model_name', 'event_type'];
  for (const field of required) {
    if (!data[field]) {
      log('ERROR', 'Missing required field for token usage', { field, data });
      return {
        success: false,
        error: `Missing required field: ${field}`
      };
    }
  }

  // 验证 token 数值
  if (data.total_tokens < 0 || data.input_tokens < 0 || data.output_tokens < 0) {
    log('ERROR', 'Invalid token values', { data });
    return {
      success: false,
      error: 'Token values cannot be negative'
    };
  }

  try {
    // 插入原始记录
    const result = await db.execute(`
      INSERT INTO token_usage (
        workspace_id, config_name, model_name, session_id,
        input_tokens, output_tokens, total_tokens,
        estimated_cost, event_type
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      data.workspace_id,
      data.config_name,
      data.model_name,
      data.session_id || null,
      data.input_tokens || 0,
      data.output_tokens || 0,
      data.total_tokens || 0,
      data.estimated_cost || null,
      data.event_type
    ]);

    // 更新每日汇总
    await updateDailyStats(data.config_name, data.total_tokens || 0, data.estimated_cost || 0, data.event_type === 'session_end' ? 1 : 0);

    log('INFO', 'Token usage recorded', { id: result.lastInsertRowid, config_name: data.config_name });

    return {
      success: true,
      id: result.lastInsertRowid
    };
  } catch (err) {
    log('ERROR', 'Failed to record token usage', { error: err.message, data });
    return {
      success: false,
      error: err.message
    };
  }
}

/**
 * 更新每日统计数据
 * @param {string} configName - 配置名称
 * @param {number} totalTokens - 总 token 数
 * @param {number} estimatedCost - 预估费用
 * @param {number} sessionCount - 会话数
 */
async function updateDailyStats(configName, totalTokens, estimatedCost, sessionCount) {
  const today = format(new Date(), 'yyyy-MM-dd');

  // 尝试更新现有记录
  const existing = await db.query(
    'SELECT * FROM daily_stats WHERE date = ? AND config_name = ?',
    [today, configName]
  );

  if (existing.length > 0) {
    // 更新
    await db.execute(`
      UPDATE daily_stats
      SET total_tokens = total_tokens + ?,
          estimated_cost = estimated_cost + ?,
          sessions_count = sessions_count + ?
      WHERE date = ? AND config_name = ?
    `, [totalTokens, estimatedCost || 0, sessionCount, today, configName]);
  } else {
    // 插入新记录 - 直接使用值而不是占位符
    await db.execute(`
      INSERT INTO daily_stats (date, config_name, total_tokens, estimated_cost, sessions_count)
      VALUES ('${today}', '${configName}', ${totalTokens}, ${estimatedCost || 0}, ${sessionCount})
    `);
  }
}

/**
 * 获取汇总数据
 * @param {object} options - 查询选项
 * @returns {object} 汇总数据
 */
async function getSummary(options = {}) {
  const { days = 30, period = 'daily' } = options;

  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);

  const summary = await db.query(`
    SELECT
      DATE(timestamp) as date,
      config_name,
      SUM(total_tokens) as total_tokens,
      SUM(estimated_cost) as estimated_cost,
      COUNT(DISTINCT session_id) as sessions_count
    FROM token_usage
    WHERE DATE(timestamp) >= DATE(?)
    GROUP BY DATE(timestamp), config_name
    ORDER BY date DESC
  `, [startDate.toISOString()]);

  // 按周期聚合
  const aggregated = aggregateByPeriod(summary, period);

  return {
    summary: aggregated,
    total: {
      total_tokens: summary.reduce((sum, r) => sum + (r.total_tokens || 0), 0),
      total_cost: summary.reduce((sum, r) => sum + (r.estimated_cost || 0), 0),
      sessions: summary.reduce((sum, r) => sum + (r.sessions_count || 0), 0)
    }
  };
}

/**
 * 按配置获取汇总
 * @param {string} configName - 配置名称
 * @param {object} options - 查询选项
 * @returns {object} 汇总数据
 */
async function getSummaryByConfig(configName, options = {}) {
  const { startDate, endDate } = options;

  let queryStr = 'SELECT * FROM daily_stats WHERE config_name = ?';
  const params = [configName];

  if (startDate) {
    queryStr += ' AND date >= ?';
    params.push(startDate);
  }

  if (endDate) {
    queryStr += ' AND date <= ?';
    params.push(endDate);
  }

  queryStr += ' ORDER BY date DESC';

  const stats = await db.query(queryStr, params);

  return {
    config_name: configName,
    stats,
    total: {
      total_tokens: stats.reduce((sum, s) => sum + (s.total_tokens || 0), 0),
      total_cost: stats.reduce((sum, s) => sum + (s.estimated_cost || 0), 0),
      sessions: stats.reduce((sum, s) => sum + (s.sessions_count || 0), 0)
    }
  };
}

/**
 * 获取趋势数据
 * @param {object} options - 查询选项
 * @returns {array} 趋势数据
 */
async function getTrend(options = {}) {
  const { granularity = 'daily', days = 30 } = options;

  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);

  const dateGroup = granularity === 'daily' ? 'DATE(timestamp)' : 'DATE_FORMAT(timestamp, "%Y-%u")';

  const result = await db.query(`
    SELECT
      ${dateGroup} as period,
      SUM(total_tokens) as total_tokens,
      SUM(estimated_cost) as estimated_cost,
      COUNT(DISTINCT session_id) as sessions_count
    FROM token_usage
    WHERE DATE(timestamp) >= DATE(?)
    GROUP BY ${dateGroup}
    ORDER BY period DESC
  `, [startDate.toISOString()]);

  return result;
}

/**
 * 获取原始记录
 * @param {object} options - 查询选项
 * @returns {array} 记录列表
 */
async function getRecords(options = {}) {
  const { limit = 100, offset = 0, sessionId, workspaceId, configName } = options;

  let queryStr = 'SELECT * FROM token_usage WHERE 1=1';
  const params = [];

  if (sessionId) {
    queryStr += ' AND session_id = ?';
    params.push(sessionId);
  }

  if (workspaceId) {
    queryStr += ' AND workspace_id = ?';
    params.push(workspaceId);
  }

  if (configName) {
    queryStr += ' AND config_name = ?';
    params.push(configName);
  }

  queryStr += ' ORDER BY timestamp DESC LIMIT ? OFFSET ?';
  params.push(limit, offset);

  const records = await db.query(queryStr, params);

  return records;
}

/**
 * 按周期聚合数据
 * @param {array} data - 原始数据
 * @param {string} period - 周期类型
 * @returns {array} 聚合后的数据
 */
function aggregateByPeriod(data, period) {
  // 简化实现，实际可以根据周期进行分组
  return data;
}

module.exports = {
  recordTokenUsage,
  getSummary,
  getSummaryByConfig,
  getTrend,
  getRecords
};