// cli/src/platform/windows.mjs
import { BasePlatform } from './base.mjs';
import path from 'path';

export class WindowsPlatform extends BasePlatform {
  getName() {
    return 'windows';
  }

  getConfigDir() {
    return path.resolve(process.env.USERPROFILE || this.getHomeDir(), '.gnc');
  }

  normalizePath(pathStr) {
    return path.win32.normalize(pathStr);
  }

  getDefaultShell() {
    return 'powershell';
  }

  supports(feature) {
    const features = ['config', 'protocol', 'notify', 'sound'];
    return features.includes(feature);
  }

  isProtocolRegistered() {
    return false;
  }
}
