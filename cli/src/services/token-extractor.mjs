// cli/src/services/token-extractor.mjs

/**
 * Token 提取器 - 支持多种 API 格式
 */
export class TokenExtractor {
  static rules = [
    // Anthropic Claude API
    {
      name: 'Anthropic',
      match: (data) => {
        const url = data.url || '';
        return url.includes('api.anthropic.com') ||
               (data.response_body && data.response_body.includes('anthropic'));
      },
      extract: (data) => {
        try {
          const response = JSON.parse(data.response_body);
          if (response.usage) {
            return {
              input_tokens: response.usage.input_tokens,
              output_tokens: response.usage.output_tokens,
              total_tokens: response.usage.input_tokens + response.usage.output_tokens,
              model: response.model
            };
          }
        } catch (e) {}
        return null;
      }
    },
    // OpenAI Chat Completions API
    {
      name: 'OpenAI',
      match: (data) => {
        const url = data.url || '';
        return url.includes('api.openai.com') ||
               url.includes('/v1/chat/completions') ||
               (data.request_body && data.request_body.includes('gpt'));
      },
      extract: (data) => {
        try {
          const response = JSON.parse(data.response_body);
          if (response.usage) {
            return {
              input_tokens: response.usage.prompt_tokens,
              output_tokens: response.usage.completion_tokens,
              total_tokens: response.usage.total_tokens,
              model: response.model
            };
          }
        } catch (e) {}
        return null;
      }
    },
    // 通用的 usage 字段格式
    {
      name: 'Generic Usage',
      match: () => true,
      extract: (data) => {
        try {
          const response = JSON.parse(data.response_body);

          const inputTokens =
            response.usage?.input_tokens ||
            response.usage?.prompt_tokens ||
            response.usage?.promptTokens ||
            response.input_tokens ||
            response.prompt_tokens;

          const outputTokens =
            response.usage?.output_tokens ||
            response.usage?.completion_tokens ||
            response.usage?.completionTokens ||
            response.output_tokens ||
            response.completion_tokens;

          if (inputTokens || outputTokens) {
            return {
              input_tokens: inputTokens || 0,
              output_tokens: outputTokens || 0,
              total_tokens: (inputTokens || 0) + (outputTokens || 0),
              model: response.model || 'unknown'
            };
          }
        } catch (e) {}
        return null;
      }
    }
  ];

  /**
   * 提取 Token 使用情况
   */
  static extract(response) {
    for (const rule of this.rules) {
      if (rule.match(response)) {
        return rule.extract(response);
      }
    }
    return null;
  }
}
