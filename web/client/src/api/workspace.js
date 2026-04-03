// web/client/src/api/workspace.js
import { API_BASE } from './base.js';

/**
 * 获取所有工作区
 * @returns {Promise<Array>} 工作区列表
 */
export async function getWorkspaces() {
  const res = await fetch(`${API_BASE}/workspaces`);
  if (!res.ok) {
    const error = await res.json();
    throw new Error(error.error?.message || `获取工作区列表失败: ${res.status}`);
  }
  return res.json();
}

/**
 * 获取单个工作区详情
 * @param {string} id 工作区 ID
 * @returns {Promise<object>} 工作区内容
 */
export async function getWorkspace(id) {
  const res = await fetch(`${API_BASE}/workspaces/${id}`);
  if (!res.ok) {
    const error = await res.json();
    throw new Error(error.error?.message || `获取工作区失败: ${res.status}`);
  }
  return res.json();
}

/**
 * 创建新工作区
 * @param {object} workspace 工作区数据
 * @returns {Promise<object>} 创建结果
 */
export async function createWorkspace(workspace) {
  const res = await fetch(`${API_BASE}/workspaces`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(workspace)
  });
  if (!res.ok) {
    const error = await res.json();
    throw new Error(error.error?.message || `创建工作区失败: ${res.status}`);
  }
  return res.json();
}

/**
 * 更新工作区
 * @param {string} id 工作区 ID
 * @param {object} updates 更新数据
 * @returns {Promise<object>} 更新后的工作区
 */
export async function updateWorkspace(id, updates) {
  const res = await fetch(`${API_BASE}/workspaces/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(updates)
  });
  if (!res.ok) {
    const error = await res.json();
    throw new Error(error.error?.message || `更新工作区失败: ${res.status}`);
  }
  return res.json();
}

/**
 * 删除工作区
 * @param {string} id 工作区 ID
 * @returns {Promise<void>}
 */
export async function deleteWorkspace(id) {
  const res = await fetch(`${API_BASE}/workspaces/${id}`, {
    method: 'DELETE'
  });
  if (!res.ok) {
    const error = await res.json();
    throw new Error(error.error?.message || `删除工作区失败: ${res.status}`);
  }
}

/**
 * 检测协议是否已注册
 * @returns {Promise<boolean>}
 */
export async function checkProtocolRegistered() {
  const res = await fetch(`${API_BASE}/protocol-registered`);
  if (!res.ok) {
    return false;
  }
  const data = await res.json();
  return data.registered;
}