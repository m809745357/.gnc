const db = require('../db/mysql');

// log 函数
function log(level, message, data = {}) {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] [${level}] ${message}`, data);
}

/**
 * 设置或更新预算
 * @param {object} data - 预算数据
 * @returns {object} 结果对象
 */
async function setBudget(data) {
  if (!data.config_name) {
    log('ERROR', 'Missing required field for budget', { field: 'config_name', data });
    return {
      success: false,
      error: 'Missing required field: config_name'
    };
  }

  try {
    // 检查是否已存在
    const existing = await db.query(
      'SELECT * FROM budget_settings WHERE config_name = ?',
      [data.config_name]
    );

    if (existing.length > 0) {
      // 更新现有记录 - 支持部分更新
      const updates = [];
      const values = [];

      if (data.period !== undefined) {
        // 验证周期类型
        const validPeriods = ['daily', 'weekly', 'monthly'];
        if (!validPeriods.includes(data.period)) {
          return {
            success: false,
            error: `Invalid period. Must be one of: ${validPeriods.join(', ')}`
          };
        }
        updates.push('period = ?');
        values.push(data.period);
      }

      if (data.token_limit !== undefined) {
        updates.push('token_limit = ?');
        values.push(data.token_limit);
      }

      if (data.cost_limit !== undefined) {
        updates.push('cost_limit = ?');
        values.push(data.cost_limit);
      }

      if (data.alert_threshold !== undefined) {
        updates.push('alert_threshold = ?');
        values.push(data.alert_threshold);
      }

      if (data.is_enabled !== undefined) {
        updates.push('is_enabled = ?');
        values.push(data.is_enabled ? 1 : 0);
      }

      if (updates.length === 0) {
        return {
          success: false,
          error: 'No fields to update'
        };
      }

      updates.push('updated_at = CURRENT_TIMESTAMP');
      values.push(data.config_name);

      await db.execute(`
        UPDATE budget_settings
        SET ${updates.join(', ')}
        WHERE config_name = ?
      `, values);

      log('INFO', 'Budget updated', { config_name: data.config_name });
      return {
        success: true,
        action: 'updated'
      };
    } else {
      // 新建记录 - 需要完整验证
      const required = ['period'];
      for (const field of required) {
        if (!data[field]) {
          log('ERROR', 'Missing required field for budget', { field, data });
          return {
            success: false,
            error: `Missing required field: ${field}`
          };
        }
      }

      // 验证周期类型
      const validPeriods = ['daily', 'weekly', 'monthly'];
      if (!validPeriods.includes(data.period)) {
        return {
          success: false,
          error: `Invalid period. Must be one of: ${validPeriods.join(', ')}`
        };
      }

      // 至少需要一个限制
      if (!data.token_limit && !data.cost_limit) {
        return {
          success: false,
          error: 'At least one of token_limit or cost_limit is required'
        };
      }

      const result = await db.execute(`
        INSERT INTO budget_settings (config_name, period, token_limit, cost_limit, alert_threshold, is_enabled)
        VALUES (?, ?, ?, ?, ?, ?)
      `, [
        data.config_name,
        data.period,
        data.token_limit || null,
        data.cost_limit || null,
        data.alert_threshold || 0.8,
        data.is_enabled !== undefined ? (data.is_enabled ? 1 : 0) : 1
      ]);

      log('INFO', 'Budget created', { id: result.lastInsertRowid, config_name: data.config_name });
      return {
        success: true,
        action: 'created',
        id: result.lastInsertRowid
      };
    }
  } catch (err) {
    log('ERROR', 'Failed to set budget', { error: err.message, data });
    return {
      success: false,
      error: err.message
    };
  }
}

/**
 * 获取预算设置
 * @param {string} configName - 配置名称
 * @returns {object|null} 预算设置
 */
async function getBudget(configName) {
  const budgets = await db.query(
    'SELECT * FROM budget_settings WHERE config_name = ?',
    [configName]
  );

  if (budgets.length === 0) {
    return null;
  }

  const budget = budgets[0];

  // 转换布尔值
  return {
    ...budget,
    is_enabled: budget.is_enabled === 1
  };
}

/**
 * 获取所有预算设置
 * @returns {array} 预算设置列表
 */
async function getAllBudgets() {
  const budgets = await db.query('SELECT * FROM budget_settings');

  return budgets.map(b => ({
    ...b,
    is_enabled: b.is_enabled === 1
  }));
}

/**
 * 检查预算使用情况
 * @param {string} configName - 配置名称
 * @returns {object} 使用情况和告警信息
 */
async function checkBudget(configName) {
  const budget = await getBudget(configName);

  if (!budget || !budget.is_enabled) {
    return {
      has_budget: false,
      alerts: []
    };
  }

  const alerts = [];
  const now = new Date();
  let startDate;

  // 根据周期计算起始日期
  switch (budget.period) {
    case 'daily':
      startDate = new Date(now.setHours(0, 0, 0, 0));
      break;
    case 'weekly':
      startDate = new Date(now);
      startDate.setDate(now.getDate() - 7);
      break;
    case 'monthly':
      startDate = new Date(now);
      startDate.setMonth(now.getMonth() - 1);
      break;
  }

  // 获取周期内的使用数据
  const usage = await db.query(`
    SELECT
      SUM(total_tokens) as total_tokens,
      SUM(estimated_cost) as total_cost
    FROM token_usage
    WHERE config_name = ?
      AND DATE(timestamp) >= DATE(?)
  `, [configName, startDate.toISOString()]);

  const totalTokens = usage[0]?.total_tokens || 0;
  const totalCost = usage[0]?.total_cost || 0;

  // 检查 token 限制
  if (budget.token_limit) {
    const tokenUsageRatio = totalTokens / budget.token_limit;
    if (tokenUsageRatio >= 1) {
      alerts.push({
        type: 'exceeded',
        metric: 'tokens',
        limit: budget.token_limit,
        used: totalTokens,
        ratio: tokenUsageRatio
      });
    } else if (tokenUsageRatio >= budget.alert_threshold) {
      alerts.push({
        type: 'warning',
        metric: 'tokens',
        limit: budget.token_limit,
        used: totalTokens,
        ratio: tokenUsageRatio,
        threshold: budget.alert_threshold
      });
    }
  }

  // 检查费用限制
  if (budget.cost_limit) {
    const costUsageRatio = totalCost / budget.cost_limit;
    if (costUsageRatio >= 1) {
      alerts.push({
        type: 'exceeded',
        metric: 'cost',
        limit: budget.cost_limit,
        used: totalCost,
        ratio: costUsageRatio
      });
    } else if (costUsageRatio >= budget.alert_threshold) {
      alerts.push({
        type: 'warning',
        metric: 'cost',
        limit: budget.cost_limit,
        used: totalCost,
        ratio: costUsageRatio,
        threshold: budget.alert_threshold
      });
    }
  }

  return {
    has_budget: true,
    budget: {
      period: budget.period,
      token_limit: budget.token_limit,
      cost_limit: budget.cost_limit,
      alert_threshold: budget.alert_threshold
    },
    usage: {
      total_tokens: totalTokens,
      total_cost: totalCost,
      period_start: startDate.toISOString()
    },
    alerts
  };
}

/**
 * 删除预算设置
 * @param {string} configName - 配置名称
 * @returns {object} 结果对象
 */
async function deleteBudget(configName) {
  try {
    await db.execute('DELETE FROM budget_settings WHERE config_name = ?', [configName]);
    log('INFO', 'Budget deleted', { config_name: configName });
    return {
      success: true
    };
  } catch (err) {
    log('ERROR', 'Failed to delete budget', { error: err.message, config_name: configName });
    return {
      success: false,
      error: err.message
    };
  }
}

/**
 * 检查所有配置的预算状态
 * @returns {array} 所有配置的预算状态
 */
async function checkAllBudgets() {
  const budgets = await getAllBudgets();
  const results = [];

  for (const budget of budgets) {
    if (budget.is_enabled) {
      const status = await checkBudget(budget.config_name);
      results.push({
        config_name: budget.config_name,
        ...status
      });
    }
  }

  return results;
}

module.exports = {
  setBudget,
  getBudget,
  getAllBudgets,
  checkBudget,
  deleteBudget,
  checkAllBudgets
};
