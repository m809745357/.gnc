// cli/src/services/config-store.mjs
import { writeFile } from 'fs/promises';
import { join } from 'path';
import { GNCDB } from './gnc-db.mjs';
import { ConfigDB } from './config-db.mjs';
import { ConfigBuilder } from './config-builder.mjs';
import { platform } from '../platform/index.mjs';

export class ConfigStore {
  constructor(dbPath = null) {
    this.gncDB = new GNCDB(dbPath);
    this.configDB = new ConfigDB(this.gncDB.db);
    this.configsDir = join(platform().getConfigDir(), 'configs');
    this.defaultFile = join(platform().getConfigDir(), 'default');
  }

  async getAll() {
    const dbConfigs = this.configDB.getAll();
    return dbConfigs.map(cfg => ({
      name: cfg.name,
      model: cfg.default_model
    }));
  }

  async get(name) {
    const dbConfig = this.configDB.getByName(name);
    if (!dbConfig) {
      throw new Error(`配置不存在: ${name}`);
    }
    return ConfigBuilder.buildConfig(dbConfig);
  }

  async exists(name) {
    const config = this.configDB.getByName(name);
    return !!config;
  }

  async getDefault() {
    const config = this.configDB.getDefault();
    if (config) {
      return config.name;
    }
    // 如果没有设置默认配置，返回第一个可用配置
    const all = this.configDB.getAll();
    return all.length > 0 ? all[0].name : null;
  }

  async setDefault(name) {
    this.configDB.setDefault(name);
  }

  async writeTempConfig(config) {
    const { tmpdir } = await import('os');
    const tmpFile = join(tmpdir(), `gnc-settings-${process.pid}.json`);
    await writeFile(tmpFile, JSON.stringify(config, null, 2), 'utf-8');
    return tmpFile;
  }

  close() {
    this.gncDB.close();
  }
}
