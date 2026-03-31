const { getConfigTemplate } = require('../src/utils/template');

describe('getConfigTemplate', () => {
  // 注意：getConfigTemplate 是纯函数，不涉及文件系统操作，无需 cleanup

  test('返回完整的配置模板', () => {
    const template = getConfigTemplate();
    expect(template).toHaveProperty('$schema');
    expect(template).toHaveProperty('model');
    expect(template).toHaveProperty('env');
    expect(template).toHaveProperty('permissions');
    expect(template.permissions).toHaveProperty('allow');
    expect(template.permissions).toHaveProperty('deny');
  });

  test('允许覆盖 model 参数', () => {
    const template = getConfigTemplate('glm-4-flash');
    expect(template.model).toBe('glm-4-flash');
  });
});