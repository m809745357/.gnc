// cli/src/services/proxy-mock.mjs

/**
 * Mock 服务 - 返回模拟数据用于测试
 */
export class ProxyMock {
  constructor(options = {}) {
    this.enabled = options.enabled ?? false;
    this.latencyMs = options.latencyMs ?? 500;

    // Mock 数据模板
    this.mockResponses = {
      // Anthropic Claude API
      anthropic: {
        '/v1/messages': (req) => ({
          id: `msg_mock_${Date.now()}`,
          type: 'message',
          role: 'assistant',
          content: [
            {
              type: 'text',
              text: 'This is a mock response from GNC Proxy Server. Mock mode is enabled.'
            }
          ],
          model: req.model || 'claude-3-mock',
          stop_reason: 'end_turn',
          usage: {
            input_tokens: 10,
            output_tokens: 25
          }
        }),
        '/v1/messages/batches': (req) => ({
          results: Array(req.requests?.length || 1).fill({
            custom_id: `batch_mock_${Date.now()}`,
            result: {
              type: 'success',
              message: {
                id: `msg_mock_${Date.now()}`,
                type: 'message',
                role: 'assistant',
                content: [{ type: 'text', text: 'Mock batch response' }],
                model: 'claude-3-mock',
                stop_reason: 'end_turn',
                usage: { input_tokens: 10, output_tokens: 20 }
              }
            }
          })
        })
      },

      // OpenAI API
      openai: {
        '/v1/chat/completions': (req) => ({
          id: `chatcmpl-mock-${Date.now()}`,
          object: 'chat.completion',
          created: Math.floor(Date.now() / 1000),
          model: req.model || 'gpt-3.5-turbo-mock',
          choices: [{
            index: 0,
            message: {
              role: 'assistant',
              content: 'This is a mock response from GNC Proxy Server.'
            },
            finish_reason: 'stop'
          }],
          usage: {
            prompt_tokens: 10,
            completion_tokens: 20,
            total_tokens: 30
          }
        })
      }
    };
  }

  /**
   * 生成 Mock 响应
   */
  async generateResponse(req, apiUrl) {
    if (!this.enabled) {
      return null;
    }

    // 模拟延迟
    await this.sleep(this.latencyMs);

    // 根据 URL 匹配 Mock 响应
    const path = new URL(apiUrl).pathname;

    // Anthropic API
    if (path.includes('/v1/messages')) {
      return this.mockResponses.anthropic['/v1/messages'](req.body || {});
    }

    // OpenAI API
    if (path.includes('/v1/chat/completions')) {
      return this.mockResponses.openai['/v1/chat/completions'](req.body || {});
    }

    // 默认 Mock 响应
    return {
      id: `mock_${Date.now()}`,
      object: 'mock.response',
      created: Math.floor(Date.now() / 1000),
      model: 'mock-model',
      choices: [{
        index: 0,
        message: { role: 'assistant', content: 'Mock response' },
        finish_reason: 'stop'
      }],
      usage: { prompt_tokens: 5, completion_tokens: 10, total_tokens: 15 }
    };
  }

  /**
   * 生成错误响应（用于测试错误处理）
   */
  async generateErrorResponse(errorType) {
    const errors = {
      'rate_limit': {
        error: {
          type: 'rate_limit_error',
          message: 'Rate limit exceeded (mock)'
        }
      },
      'invalid_request': {
        error: {
          type: 'invalid_request_error',
          message: 'Invalid request (mock)'
        }
      },
      'server_error': {
        error: {
          type: 'internal_server_error',
          message: 'Internal server error (mock)'
        }
      }
    };

    return errors[errorType] || errors['server_error'];
  }

  /**
   * 睡眠
   */
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}
