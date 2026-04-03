// cli/src/services/config-builder.mjs
import { BASE_CONFIG_TEMPLATE } from '../templates/base-config.mjs';
import { platform } from '../platform/index.mjs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

export class ConfigBuilder {
  static buildHooksPaths() {
    const homeDir = platform().getHomeDir();
    const nodePath = platform().getNodePath();
    const gncPath = process.argv[1] || 'gnc'; // 获取当前 gnc 可执行文件路径

    // 使用 JSON.stringify 自动转义特殊字符
    const escapedNodePath = JSON.stringify(nodePath).slice(1, -1);
    const escapedGncPath = JSON.stringify(gncPath).slice(1, -1);

    return {
      '{{GNC_HOOK_NOTIFY}}': `"${escapedGncPath}" hook notify`,
      '{{GNC_HOOK_DIALOGUE}}': `"${escapedGncPath}" hook dialogue`,
      '{{GNC_HUD_COMMAND}}': `"${escapedNodePath}" "${homeDir}/.claude/plugins/cache/claude-hud/claude-hud/0.0.7/dist/index.js"`
    };
  }

  static replacePlaceholders(config, replacements) {
    // 深拷贝配置对象
    const configCopy = JSON.parse(JSON.stringify(config));

    // 递归替换对象中的占位符
    function replaceInObject(obj) {
      if (typeof obj === 'string') {
        let result = obj;
        for (const [placeholder, value] of Object.entries(replacements)) {
          result = result.replaceAll(placeholder, value);
        }
        return result;
      } else if (Array.isArray(obj)) {
        return obj.map(replaceInObject);
      } else if (obj !== null && typeof obj === 'object') {
        const result = {};
        for (const [key, value] of Object.entries(obj)) {
          result[key] = replaceInObject(value);
        }
        return result;
      }
      return obj;
    }

    return replaceInObject(configCopy);
  }

  static buildConfig(dbConfig) {
    let config = JSON.parse(JSON.stringify(BASE_CONFIG_TEMPLATE));

    // 合并环境变量
    config.env = {
      ...config.env,
      'ANTHROPIC_AUTH_TOKEN': dbConfig.auth_token,
      'ANTHROPIC_BASE_URL': dbConfig.base_url,
      'ANTHROPIC_DEFAULT_HAIKU_MODEL': dbConfig.haiku_model || '',
      'ANTHROPIC_DEFAULT_OPUS_MODEL': dbConfig.opus_model || '',
      'ANTHROPIC_DEFAULT_SONNET_MODEL': dbConfig.sonnet_model || '',
      'ANTHROPIC_REASONING_MODEL': dbConfig.reasoning_model || '',
      'ANTHROPIC_MODEL': dbConfig.default_model
    };

    // 设置模型
    config.model = dbConfig.default_model;

    // 替换动态路径占位符
    const hooksPaths = this.buildHooksPaths();
    config = this.replacePlaceholders(config, hooksPaths);

    return config;
  }

  static getEnvVars(dbConfig) {
    return {
      'ANTHROPIC_AUTH_TOKEN': dbConfig.auth_token,
      'ANTHROPIC_BASE_URL': dbConfig.base_url,
      'ANTHROPIC_DEFAULT_HAIKU_MODEL': dbConfig.haiku_model || '',
      'ANTHROPIC_DEFAULT_OPUS_MODEL': dbConfig.opus_model || '',
      'ANTHROPIC_DEFAULT_SONNET_MODEL': dbConfig.sonnet_model || '',
      'ANTHROPIC_REASONING_MODEL': dbConfig.reasoning_model || '',
      'ANTHROPIC_MODEL': dbConfig.default_model
    };
  }

  static validateConfig(dbConfig) {
    const errors = [];

    if (!dbConfig.auth_token) {
      errors.push('auth_token is required');
    }
    if (!dbConfig.base_url) {
      errors.push('base_url is required');
    }
    if (!dbConfig.default_model) {
      errors.push('default_model is required');
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }
}
