// web/server/src/utils/protocol.js

/**
 * 生成协议 URL
 * @param {string} config - 配置名称
 * @param {string} dir - 工作区路径
 * @param {string} shell - Shell 类型（默认：powershell）
 * @returns {string} 协议 URL
 */
function generateProtocolUrl(config, dir, shell = 'powershell') {
  const encodedConfig = encodeURIComponent(config);
  const encodedDir = encodeURIComponent(dir);
  return `gnc://claude?config=${encodedConfig}&dir=${encodedDir}&shell=${shell}`;
}

/**
 * 解析协议 URL
 * @param {string} url - 协议 URL
 * @returns {object} 解析后的参数对象
 */
function parseProtocolUrl(url) {
  try {
    // 移除协议前缀
    const queryString = url.replace('gnc://claude?', '');

    // 解析查询参数
    const params = new URLSearchParams(queryString);

    return {
      config: params.get('config') || '',
      dir: params.get('dir') || '',
      shell: params.get('shell') || 'powershell'
    };
  } catch (error) {
    throw new Error(`Invalid protocol URL: ${error.message}`);
  }
}

module.exports = {
  generateProtocolUrl,
  parseProtocolUrl
};