// cli/src/services/config-builder.mjs
import { BASE_CONFIG_TEMPLATE } from '../templates/base-config.mjs';
import { platform } from '../platform/index.mjs';

export class ConfigBuilder {
  static buildHooksPaths() {
    const configDir = platform().getConfigDir();
    const nodePath = platform().getNodePath();

    return {
      '{{GNC_HOOK_NOTIFY}}': `powershell -ExecutionPolicy Bypass -File "${configDir}/scripts/notify-hook.ps1" -Workspace {{cwd}}`,
      '{{GNC_HUD_COMMAND}}': `"${nodePath}" "${configDir}/plugins/cache/claude-hud/claude-hud/0.0.7/dist/index.js"`
    };
  }

  static replacePlaceholders(config, replacements) {
    const configStr = JSON.stringify(config);
    let replaced = configStr;

    for (const [placeholder, value] of Object.entries(replacements)) {
      replaced = replaced.replaceAll(placeholder, value);
    }

    return JSON.parse(replaced);
  }

  static buildConfig(dbConfig) {
    const config = JSON.parse(JSON.stringify(BASE_CONFIG_TEMPLATE));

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
