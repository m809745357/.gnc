// web/server/tests/protocol.test.js
const { generateProtocolUrl, parseProtocolUrl } = require('../src/utils/protocol');

describe('Protocol Utils', () => {
  describe('generateProtocolUrl', () => {
    test('生成正确格式的协议 URL', () => {
      const url = generateProtocolUrl('glm-pro', 'C:/Users/test/backend', 'powershell');
      expect(url).toBe('gnc://claude?config=glm-pro&dir=C%3A%2FUsers%2Ftest%2Fbackend&shell=powershell');
    });

    test('对特殊字符进行 URL 编码', () => {
      const url = generateProtocolUrl('测试配置', 'D:/My Projects/app v1.2', 'git-bash');
      expect(url).toContain('config=%E6%B5%8B%E8%AF%95%E9%85%8D%E7%BD%AE');
      expect(url).toContain('dir=D%3A%2FMy%20Projects%2Fapp%20v1.2');
    });

    test('默认 shell 为 powershell', () => {
      const url = generateProtocolUrl('glm-pro', 'C:/Users/test/backend');
      expect(url).toContain('shell=powershell');
    });
  });

  describe('parseProtocolUrl', () => {
    test('解析协议 URL 参数', () => {
      const url = 'gnc://claude?config=glm-pro&dir=C%3A%2FUsers%2Ftest%2Fbackend&shell=powershell';
      const params = parseProtocolUrl(url);
      expect(params).toEqual({
        config: 'glm-pro',
        dir: 'C:/Users/test/backend',
        shell: 'powershell'
      });
    });

    test('解码 URL 编码的参数', () => {
      const url = 'gnc://claude?config=%E6%B5%8B%E8%AF%95%E9%85%8D%E7%BD%AE&dir=D%3A%2FMy%20Projects';
      const params = parseProtocolUrl(url);
      expect(params.config).toBe('测试配置');
      expect(params.dir).toBe('D:/My Projects');
    });

    test('处理缺失的参数', () => {
      const url = 'gnc://claude?config=glm-pro&dir=C%3A%2Ftest';
      const params = parseProtocolUrl(url);
      expect(params.config).toBe('glm-pro');
      expect(params.dir).toBe('C:/test');
      expect(params.shell).toBe('powershell'); // 默认值
    });
  });
});