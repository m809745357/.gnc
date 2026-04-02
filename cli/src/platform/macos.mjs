// cli/src/platform/macos.mjs
import { BasePlatform } from './base.mjs';
import path from 'path';

export class MacOSPlatform extends BasePlatform {
  getName() {
    return 'macos';
  }

  getConfigDir() {
    return path.resolve(this.getHomeDir(), '.gnc');
  }

  normalizePath(pathStr) {
    return path.normalize(pathStr);
  }

  getDefaultShell() {
    return 'zsh';
  }

  supports(feature) {
    const features = ['config', 'protocol', 'notify', 'sound'];
    return features.includes(feature);
  }

  isProtocolRegistered() {
    return false;
  }
}
