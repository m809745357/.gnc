// web/client/src/api/config.js
import { API_BASE } from './base.js';

export async function getConfigs() {
  const res = await fetch(`${API_BASE}/configs`);
  if (!res.ok) throw new Error(`获取配置列表失败: ${res.status}`);
  return res.json();
}

export async function getConfig(name) {
  const res = await fetch(`${API_BASE}/configs/${name}`);
  if (!res.ok) throw new Error(`获取配置失败: ${res.status}`);
  return res.json();
}

export async function createConfig(name, content) {
  const res = await fetch(`${API_BASE}/configs`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, content })
  });
  if (!res.ok) throw new Error(`创建配置失败: ${res.status}`);
  return res.json();
}

export async function updateConfig(name, content) {
  const res = await fetch(`${API_BASE}/configs/${name}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(content)
  });
  if (!res.ok) throw new Error(`更新配置失败: ${res.status}`);
  return res.json();
}

export async function deleteConfig(name) {
  const res = await fetch(`${API_BASE}/configs/${name}`, { method: 'DELETE' });
  if (!res.ok) throw new Error(`删除配置失败: ${res.status}`);
}

export async function getDefaultConfig() {
  const res = await fetch(`${API_BASE}/default`);
  if (!res.ok) throw new Error(`获取默认配置失败: ${res.status}`);
  return res.json();
}

export async function setDefaultConfig(name) {
  const res = await fetch(`${API_BASE}/default`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name })
  });
  if (!res.ok) throw new Error(`设置默认配置失败: ${res.status}`);
  return res.json();
}