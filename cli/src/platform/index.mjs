// cli/src/platform/index.mjs
import { WindowsPlatform } from './windows.mjs';
import { LinuxPlatform } from './linux.mjs';
import { MacOSPlatform } from './macos.mjs';

// 单例实例
let platformInstance = null;

export function createPlatform() {
  const platformType = process.platform;
  switch (platformType) {
    case 'win32':
      return new WindowsPlatform();
    case 'darwin':
      return new MacOSPlatform();
    default:
      return new LinuxPlatform();
  }
}

// 获取平台单例
export function platform() {
  if (!platformInstance) {
    platformInstance = createPlatform();
  }
  return platformInstance;
}
