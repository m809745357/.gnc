import { API_BASE } from './base.js';

const NOTIFICATIONS_API = `${API_BASE}/notifications`;

export async function getSettings() {
  const res = await fetch(`${NOTIFICATIONS_API}/settings`);
  if (!res.ok) throw new Error(`获取配置失败: ${res.status}`);
  return res.json();
}

export async function updateSettings(settings) {
  const res = await fetch(`${NOTIFICATIONS_API}/settings`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(settings)
  });
  if (!res.ok) throw new Error(`更新配置失败: ${res.status}`);
  return res.json();
}

export async function getStatus() {
  const res = await fetch(`${NOTIFICATIONS_API}/status`);
  if (!res.ok) throw new Error(`获取状态失败: ${res.status}`);
  return res.json();
}

export async function sendTestNotification(type = 'stop', workspace = 'test-workspace', message = '测试通知') {
  const res = await fetch(`${NOTIFICATIONS_API}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type, workspace, message })
  });
  if (!res.ok) throw new Error(`发送测试通知失败: ${res.status}`);
  return res.json();
}