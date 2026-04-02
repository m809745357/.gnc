// cli/src/services/config-store.mjs
import { readFile, writeFile, readdir, access } from 'fs/promises';
import { join, dirname } from 'path';
import { platform } from '../platform/index.mjs';
import { ensureDir } from '../utils/path.mjs';

export class ConfigStore {
  constructor() {
    this.configsDir = join(platform().getConfigDir(), 'configs');
    this.defaultFile = join(platform().getConfigDir(), 'default');
  }

  async getAll() {
    try {
      await ensureDir(this.configsDir);
      const files = await readdir(this.configsDir);
      const configs = [];

      for (const file of files) {
        if (!file.endsWith('.json')) continue;
        try {
          const content = await readFile(join(this.configsDir, file), 'utf-8');
          const config = JSON.parse(content);
          configs.push({
            name: file.replace('.json', ''),
            model: config.model || null
          });
        } catch (err) {
          continue;
        }
      }
      return configs;
    } catch (err) {
      return [];
    }
  }

  async get(name) {
    const configFile = join(this.configsDir, `${name}.json`);
    try {
      const content = await readFile(configFile, 'utf-8');
      return JSON.parse(content);
    } catch (err) {
      throw new Error(`配置读取失败: ${name}`);
    }
  }

  async exists(name) {
    const configFile = join(this.configsDir, `${name}.json`);
    try {
      await access(configFile);
      return true;
    } catch {
      return false;
    }
  }

  async getDefault() {
    try {
      const content = await readFile(this.defaultFile, 'utf-8');
      return content.trim();
    } catch {
      return 'glm';
    }
  }

  async setDefault(name) {
    await ensureDir(dirname(this.defaultFile));
    await writeFile(this.defaultFile, name.trim(), 'utf-8');
  }

  async writeTempConfig(config) {
    const { tmpdir } = await import('os');
    const tmpFile = join(tmpdir(), `gnc-settings-${process.pid}.json`);
    await writeFile(tmpFile, JSON.stringify(config, null, 2), 'utf-8');
    return tmpFile;
  }
}
