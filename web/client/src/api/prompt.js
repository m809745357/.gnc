import { API_BASE } from './base.js';

const PROMPTS_API = `${API_BASE}/prompts`;

export async function listTemplates(params = {}) {
  const query = new URLSearchParams(params).toString();
  const url = query ? `${PROMPTS_API}?${query}` : PROMPTS_API;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`获取模板列表失败: ${res.status}`);
  return res.json();
}

export async function getTemplate(id) {
  const res = await fetch(`${PROMPTS_API}/${id}`);
  if (!res.ok) throw new Error(`获取模板失败: ${res.status}`);
  return res.json();
}

export async function createTemplate(data) {
  const res = await fetch(PROMPTS_API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
  if (!res.ok) throw new Error(`创建模板失败: ${res.status}`);
  return res.json();
}

export async function updateTemplate(id, data) {
  const res = await fetch(`${PROMPTS_API}/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
  if (!res.ok) throw new Error(`更新模板失败: ${res.status}`);
  return res.json();
}

export async function deleteTemplate(id) {
  const res = await fetch(`${PROMPTS_API}/${id}`, {
    method: 'DELETE'
  });
  if (!res.ok) throw new Error(`删除模板失败: ${res.status}`);
  return res.json();
}

export async function useTemplate(id, variables = {}) {
  const res = await fetch(`${PROMPTS_API}/${id}/use`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ variables })
  });
  if (!res.ok) throw new Error(`使用模板失败: ${res.status}`);
  return res.json();
}

export async function toggleFavorite(id) {
  const res = await fetch(`${PROMPTS_API}/${id}/favorite`, {
    method: 'PATCH'
  });
  if (!res.ok) throw new Error(`操作失败: ${res.status}`);
  return res.json();
}

export async function getCategories() {
  const res = await fetch(`${PROMPTS_API}/categories`);
  if (!res.ok) throw new Error(`获取分类失败: ${res.status}`);
  return res.json();
}
