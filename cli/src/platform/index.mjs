// cli/src/platform/index.mjs
import { WindowsPlatform } from './windows.mjs';
import { LinuxPlatform } from './linux.mjs';
import { MacOSPlatform } from './macos.mjs';

export function createPlatform() {
  const platform = process.platform;
  switch (platform) {
    case 'win32':
      return new WindowsPlatform();
    case 'darwin':
      return new MacOSPlatform();
    default:
      return new LinuxPlatform();
  }
}

export const platform = createPlatform();
