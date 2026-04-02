/**
 * Dialogue Database Service
 * 对话统计数据库操作服务
 */

const db = require('../db/mysql');

/**
 * 插入对话记录
 * @param {object} data - 对话数据
 * @returns {object} 执行结果
 */
async function insertDialogue(data) {
  const sql = `
    INSERT INTO dialogues (
      content, workspace, workspace_id, session_id, config_name
    ) VALUES (?, ?, ?, ?, ?)
  `;

  const params = [
    data.content || '',
    data.workspace || '',
    data.workspace_id || '',
    data.session_id || '',
    data.config_name || 'default'
  ];

  const [result] = await db.execute(sql, params);

  return {
    lastInsertRowid: result.insertId
  };
}

/**
 * 更新词频统计
 * @param {array} words - 词语数组
 * @returns {object} 执行结果
 */
async function updateWordFrequency(words) {
  if (!words || words.length === 0) {
    return { changes: 0 };
  }

  let totalChanges = 0;

  for (const word of words) {
    if (!word || typeof word !== 'string' || word.trim().length === 0) {
      continue;
    }

    // 检查词语是否已存在
    const existing = await db.query(
      'SELECT frequency FROM word_frequency WHERE word = ?',
      [word]
    );

    if (existing.length > 0) {
      // 更新频率和时间
      const result = await db.execute(
        'UPDATE word_frequency SET frequency = frequency + 1, last_seen = CURRENT_TIMESTAMP WHERE word = ?',
        [word]
      );
      totalChanges += result.affectedRows;
    } else {
      // 插入新词语
      const result = await db.execute(
        'INSERT INTO word_frequency (word, frequency) VALUES (?, 1)',
        [word]
      );
      totalChanges += result.affectedRows;
    }
  }

  return { changes: totalChanges };
}

/**
 * 获取高频词汇
 * @param {number} limit - 返回数量限制
 * @param {string} startDate - 开始日期（可选）
 * @param {string} endDate - 结束日期（可选）
 * @returns {array} 词汇列表
 */
async function getTopWords(limit = 50, startDate = null, endDate = null) {
  let sql = `
    SELECT word, frequency, last_seen
    FROM word_frequency
  `;

  const params = [];

  if (startDate || endDate) {
    const conditions = [];
    if (startDate) {
      conditions.push('last_seen >= ?');
      params.push(startDate);
    }
    if (endDate) {
      conditions.push('last_seen <= ?');
      params.push(endDate);
    }
    sql += ' WHERE ' + conditions.join(' AND ');
  }

  sql += `
    ORDER BY frequency DESC
    LIMIT ?
  `;
  params.push(limit);

  return await db.query(sql, params);
}

/**
 * 获取所有对话记录（带过滤）
 * @param {object} filters - 过滤条件
 * @returns {array} 对话列表
 */
async function getAllDialogues(filters = {}) {
  let sql = 'SELECT * FROM dialogues';
  const conditions = [];
  const params = [];

  if (filters.workspace_id) {
    conditions.push('workspace_id = ?');
    params.push(filters.workspace_id);
  }

  if (filters.session_id) {
    conditions.push('session_id = ?');
    params.push(filters.session_id);
  }

  if (filters.start_date) {
    conditions.push('timestamp >= ?');
    params.push(filters.start_date);
  }

  if (filters.end_date) {
    conditions.push('timestamp <= ?');
    params.push(filters.end_date);
  }

  if (filters.config_name) {
    conditions.push('config_name = ?');
    params.push(filters.config_name);
  }

  if (conditions.length > 0) {
    sql += ' WHERE ' + conditions.join(' AND ');
  }

  sql += ' ORDER BY timestamp DESC';

  if (filters.limit) {
    sql += ' LIMIT ?';
    params.push(filters.limit);
  }

  return await db.query(sql, params);
}

/**
 * 获取高频指令
 * @param {number} limit - 返回数量限制
 * @param {string} startDate - 开始日期（可选）
 * @param {string} endDate - 结束日期（可选）
 * @returns {array} 指令列表
 */
async function getTopCommands(limit = 20, startDate = null, endDate = null) {
  let sql = `
    SELECT command, frequency, last_used
    FROM commands
  `;

  const params = [];

  if (startDate || endDate) {
    const conditions = [];
    if (startDate) {
      conditions.push('last_used >= ?');
      params.push(startDate);
    }
    if (endDate) {
      conditions.push('last_used <= ?');
      params.push(endDate);
    }
    sql += ' WHERE ' + conditions.join(' AND ');
  }

  sql += `
    ORDER BY frequency DESC
    LIMIT ?
  `;
  params.push(limit);

  return await db.query(sql, params);
}

/**
 * 更新指令统计
 * @param {string} command - 指令名称
 * @param {string} args - 指令参数（可选）
 * @returns {object} 执行结果
 */
async function updateCommandStats(command, args = null) {
  if (!command) {
    return { changes: 0 };
  }

  // 检查指令是否已存在
  const existing = await db.query(
    'SELECT frequency FROM commands WHERE command = ?',
    [command]
  );

  if (existing.length > 0) {
    // 更新频率和使用时间
    return await db.execute(
      'UPDATE commands SET frequency = frequency + 1, last_used = CURRENT_TIMESTAMP WHERE command = ?',
      [command]
    );
  } else {
    // 插入新指令
    return await db.execute(
      'INSERT INTO commands (command, args) VALUES (?, ?)',
      [command, args]
    );
  }
}

/**
 * 删除旧对话记录（数据保留策略）
 * @param {number} days - 保留天数
 * @returns {object} 执行结果
 */
async function deleteOldDialogues(days = 90) {
  const sql = `
    DELETE FROM dialogues
    WHERE timestamp < DATE_SUB(NOW(), INTERVAL ? DAY)
  `;

  return await db.execute(sql, [days]);
}

/**
 * 获取每日趋势数据
 * @param {string} startDate - 开始日期
 * @param {string} endDate - 结束日期
 * @returns {array} 趋势数据
 */
async function getDailyTrend(startDate, endDate) {
  const sql = `
    SELECT
      DATE(timestamp) as date,
      COUNT(*) as count
    FROM dialogues
    WHERE DATE(timestamp) >= DATE(?)
      AND DATE(timestamp) <= DATE(?)
    GROUP BY DATE(timestamp)
    ORDER BY date ASC
  `;

  return await db.query(sql, [startDate, endDate]);
}

/**
 * 保存关键词
 * @param {number} dialogueId - 对话 ID
 * @param {array} keywords - 关键词数组 [{ word, weight }]
 * @returns {object} 执行结果
 */
async function saveKeywords(dialogueId, keywords) {
  if (!keywords || keywords.length === 0) {
    return { changes: 0 };
  }

  let totalChanges = 0;

  for (const keyword of keywords) {
    if (!keyword || !keyword.word) {
      continue;
    }

    const result = await db.execute(
      'INSERT INTO keywords (keyword, weight, dialogue_id) VALUES (?, ?, ?)',
      [keyword.word, keyword.weight || 0, dialogueId]
    );
    totalChanges += result.affectedRows;
  }

  return { changes: totalChanges };
}

/**
 * 获取关键词统计
 * @param {number} limit - 返回数量限制
 * @returns {array} 关键词列表
 */
async function getTopKeywords(limit = 50) {
  const sql = `
    SELECT keyword, SUM(weight) as total_weight, COUNT(*) as count
    FROM keywords
    GROUP BY keyword
    ORDER BY total_weight DESC
    LIMIT ?
  `;

  return await db.query(sql, [limit]);
}

/**
 * 获取统计概览
 * @returns {object} 统计数据
 */
async function getStatsOverview() {
  const totalDialogues = await db.query('SELECT COUNT(*) as count FROM dialogues');
  const totalWords = await db.query('SELECT COUNT(*) as count FROM word_frequency');
  const totalCommands = await db.query('SELECT COUNT(*) as count FROM commands');
  const recentDialogues = await db.query(`
    SELECT COUNT(*) as count
    FROM dialogues
    WHERE timestamp >= DATE_SUB(NOW(), INTERVAL 7 DAY)
  `);

  return {
    totalDialogues: totalDialogues[0]?.count || 0,
    totalWords: totalWords[0]?.count || 0,
    totalCommands: totalCommands[0]?.count || 0,
    recentDialogues: recentDialogues[0]?.count || 0
  };
}

module.exports = {
  insertDialogue,
  updateWordFrequency,
  getTopWords,
  getAllDialogues,
  getTopCommands,
  updateCommandStats,
  deleteOldDialogues,
  getDailyTrend,
  saveKeywords,
  getTopKeywords,
  getStatsOverview
};
