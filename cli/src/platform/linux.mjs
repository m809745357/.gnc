// cli/src/platform/linux.mjs
import { BasePlatform } from './base.mjs';
import path from 'path';

export class LinuxPlatform extends BasePlatform {
  getName() {
    return 'linux';
  }

  getConfigDir() {
    return path.resolve(this.getHomeDir(), '.gnc');
  }

  normalizePath(pathStr) {
    return path.normalize(pathStr);
  }

  getDefaultShell() {
    return 'bash';
  }

  supports(feature) {
    const features = ['config', 'protocol', 'notify', 'sound'];
    return features.includes(feature);
  }

  isProtocolRegistered() {
    return false;
  }
}
