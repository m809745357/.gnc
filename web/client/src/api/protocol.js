// web/client/src/api/protocol.js

/**
 * 生成协议 URL
 * @param {string} config - 配置名称
 * @param {string} dir - 工作区路径
 * @param {string} shell - Shell 类型（默认：powershell）
 * @returns {string} 协议 URL
 */
export function generateProtocolUrl(config, dir, shell = 'powershell') {
  const encodedConfig = encodeURIComponent(config);
  const encodedDir = encodeURIComponent(dir);
  return `gnc://claude?config=${encodedConfig}&dir=${encodedDir}&shell=${shell}`;
}