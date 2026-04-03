// cli/src/platform/base.mjs

import { PlatformInterface } from './interface.mjs';
import { homedir } from 'os';
import { execSync } from 'child_process';

/**
 * 平台基础实现类
 * 提供跨平台共享的逻辑
 */
export class BasePlatform extends PlatformInterface {

  /**
   * 获取用户主目录
   * @returns {string} 用户主目录路径
   */
  getHomeDir() {
    return homedir();
  }

  /**
   * 解析波浪号路径
   * @param {string} path - 可能包含 ~ 的路径
   * @returns {string} 解析后的绝对路径
   */
  resolveHomePath(path) {
    if (path.startsWith('~')) {
      return this.getHomeDir() + path.slice(1);
    }
    return path;
  }

  /**
   * 获取 Node.js 可执行文件路径
   * @returns {string} Node.js 路径
   */
  getNodePath() {
    try {
      if (process.platform === 'win32') {
        // where node 可能返回多个路径，只取第一个
        const paths = execSync('where node', { encoding: 'utf-8' }).trim().split(/\r?\n/);
        return paths[0] || 'node';
      } else {
        return execSync('which node', { encoding: 'utf-8' }).trim();
      }
    } catch {
      return 'node'; // fallback
    }
  }

  /**
   * 检查协议是否已注册
   * @returns {boolean}
   */
  isProtocolRegistered() {
    // 默认实现：子类可以覆盖
    return false;
  }

  /**
   * 默认 supports 实现
   * @param {string} feature - 功能名称
   * @returns {boolean}
   */
  supports(feature) {
    const supportedFeatures = ['config'];
    return supportedFeatures.includes(feature);
  }
}
