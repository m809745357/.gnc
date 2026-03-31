/**
 * 获取配置模板
 * @param {string} model - 模型名称，默认为 glm-4.7
 * @returns {object} 配置模板对象
 */
function getConfigTemplate(model = 'glm-4.7') {
  return {
    $schema: 'https://json.schemastore.org/claude-code-settings.json',
    model,
    env: {},
    permissions: {
      allow: [],
      deny: []
    }
  };
}

module.exports = { getConfigTemplate };