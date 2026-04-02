/**
 * 平台抽象接口
 * 所有平台实现必须实现这些方法
 */
export class PlatformInterface {

  // ============ 协议注册 ============

  /**
   * 注册 gnc:// 协议
   * @param {Object} options - 注册选项
   * @param {string} options.handlerPath - 处理器脚本路径
   * @returns {Promise<boolean>} 是否成功
   */
  async registerProtocol({ handlerPath }) {
    throw new Error('Must implement registerProtocol');
  }

  /**
   * 注销 gnc:// 协议
   * @returns {Promise<boolean>} 是否成功
   */
  async unregisterProtocol() {
    throw new Error('Must implement unregisterProtocol');
  }

  /**
   * 检查协议是否已注册
   * @returns {boolean} 是否已注册
   */
  isProtocolRegistered() {
    throw new Error('Must implement isProtocolRegistered');
  }

  // ============ 系统通知 ============

  /**
   * 显示系统通知
   * @param {Object} options - 通知选项
   * @param {string} options.title - 标题
   * @param {string} options.message - 消息内容
   * @param {string} options.type - 类型: info|warning|error
   * @param {boolean} options.sound - 是否播放声音
   * @returns {Promise<boolean>} 是否成功
   */
  async notify({ title, message, type = 'info', sound = false }) {
    throw new Error('Must implement notify');
  }

  // ============ 声音播放 ============

  /**
   * 播放声音文件
   * @param {string} soundPath - 声音文件路径
   * @returns {Promise<boolean>} 是否成功
   */
  async playSound(soundPath) {
    throw new Error('Must implement playSound');
  }

  // ============ 终端管理 ============

  /**
   * 在指定目录启动终端
   * @param {Object} options - 启动选项
   * @param {string} options.cwd - 工作目录
   * @param {string} options.shell - shell 类型
   * @param {string} options.command - 要执行的命令
   * @returns {Promise<boolean>} 是否成功
   */
  async launchTerminal({ cwd, shell, command }) {
    throw new Error('Must implement launchTerminal');
  }

  // ============ 路径处理 ============

  /**
   * 获取平台名称
   * @returns {string} platform: windows|linux|macos
   */
  getName() {
    throw new Error('Must implement getName');
  }

  /**
   * 获取配置目录路径
   * @returns {string} 配置目录绝对路径
   */
  getConfigDir() {
    throw new Error('Must implement getConfigDir');
  }

  /**
   * 规范化路径（转换为平台标准格式）
   * @param {string} path - 原始路径
   * @returns {string} 规范化后的路径
   */
  normalizePath(path) {
    throw new Error('Must implement normalizePath');
  }

  /**
   * 解析波浪号路径
   * @param {string} path - 可能包含 ~ 的路径
   * @returns {string} 解析后的绝对路径
   */
  resolveHomePath(path) {
    throw new Error('Must implement resolveHomePath');
  }

  // ============ 终端信息 ============

  /**
   * 获取默认 shell 类型
   * @returns {string} shell 类型: powershell|pwsh|bash|zsh|cmd
   */
  getDefaultShell() {
    throw new Error('Must implement getDefaultShell');
  }

  /**
   * 检查是否支持某功能
   * @param {string} feature - 功能名称: protocol|notify|sound|config
   * @returns {boolean} 是否支持
   */
  supports(feature) {
    throw new Error('Must implement supports');
  }

  /**
   * 获取用户主目录
   * @returns {string} 用户主目录路径
   */
  getHomeDir() {
    throw new Error('Must implement getHomeDir');
  }
}
