/**
 * Dialogue Stats API Client
 * 对话统计 API 客户端
 */

import { API_BASE } from './base.js';

const DIALOGUE_API = `${API_BASE}/dialogue`;

/**
 * 获取统计概览
 * @returns {Promise<object>} 统计数据
 */
export async function getStats() {
  const response = await fetch(`${DIALOGUE_API}/stats`);
  const result = await response.json();
  return result.success ? result.data : null;
}

/**
 * 获取趋势数据
 * @param {string} startDate - 开始日期 (YYYY-MM-DD)
 * @param {string} endDate - 结束日期 (YYYY-MM-DD)
 * @returns {Promise<Array>} 趋势数据
 */
export async function getTrend(startDate, endDate) {
  const params = new URLSearchParams({ start: startDate, end: endDate });
  const response = await fetch(`${DIALOGUE_API}/trend?${params}`);
  const result = await response.json();
  return result.success ? result.data : [];
}

/**
 * 获取词频统计
 * @param {number} limit - 返回数量限制
 * @param {string} startDate - 开始日期 (可选)
 * @param {string} endDate - 结束日期 (可选)
 * @returns {Promise<Array>} 词频数据
 */
export async function getTopWords(limit = 50, startDate = null, endDate = null) {
  const params = new URLSearchParams({ limit: limit.toString() });
  if (startDate) params.append('start', startDate);
  if (endDate) params.append('end', endDate);

  const response = await fetch(`${DIALOGUE_API}/words?${params}`);
  const result = await response.json();
  return result.success ? result.data : [];
}

/**
 * 获取关键词统计
 * @param {number} limit - 返回数量限制
 * @returns {Promise<Array>} 关键词数据
 */
export async function getTopKeywords(limit = 50) {
  const params = new URLSearchParams({ limit: limit.toString() });
  const response = await fetch(`${DIALOGUE_API}/keywords?${params}`);
  const result = await response.json();
  return result.success ? result.data : [];
}

/**
 * 获取指令统计
 * @param {number} limit - 返回数量限制
 * @param {string} startDate - 开始日期 (可选)
 * @param {string} endDate - 结束日期 (可选)
 * @returns {Promise<Array>} 指令数据
 */
export async function getTopCommands(limit = 20, startDate = null, endDate = null) {
  const params = new URLSearchParams({ limit: limit.toString() });
  if (startDate) params.append('start', startDate);
  if (endDate) params.append('end', endDate);

  const response = await fetch(`${DIALOGUE_API}/commands?${params}`);
  const result = await response.json();
  return result.success ? result.data : [];
}

/**
 * 记录对话
 * @param {object} data - 对话数据
 * @returns {Promise<object>} 执行结果
 */
export async function recordDialogue(data) {
  const response = await fetch(`${DIALOGUE_API}/dialogue`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(data)
  });
  const result = await response.json();
  return result.success ? result.data : null;
}

/**
 * 获取对话记录列表
 * @param {object} filters - 过滤条件
 * @returns {Promise<Array>} 对话列表
 */
export async function getDialogues(filters = {}) {
  const params = new URLSearchParams();
  Object.keys(filters).forEach(key => {
    if (filters[key] !== undefined && filters[key] !== null) {
      params.append(key, filters[key].toString());
    }
  });

  const response = await fetch(`${DIALOGUE_API}/dialogues?${params}`);
  const result = await response.json();
  return result.success ? result.data : [];
}

/**
 * 清理旧对话记录
 * @param {number} days - 保留天数
 * @returns {Promise<object>} 执行结果
 */
export async function cleanupOldDialogues(days = 90) {
  const response = await fetch(`${DIALOGUE_API}/cleanup`, {
    method: 'DELETE',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ days })
  });
  const result = await response.json();
  return result.success ? result.data : null;
}

export default {
  getStats,
  getTrend,
  getTopWords,
  getTopKeywords,
  getTopCommands,
  recordDialogue,
  getDialogues,
  cleanupOldDialogues
};
