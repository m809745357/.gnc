// cli/src/services/config-store.mjs
import { writeFile } from 'fs/promises';
import { join } from 'path';
import { GNCDB } from './gnc-db.mjs';
import { ConfigDB } from './config-db.mjs';
import { ConfigBuilder } from './config-builder.mjs';

export class ConfigStore {
  constructor(dbPath = null) {
    this.gncDB = new GNCDB(dbPath);
    this.dbReady = false;
    this.configDB = null;
    this._initPromise = this._init();
  }

  async _init() {
    await this.gncDB.ready();
    this.configDB = new ConfigDB(this.gncDB.db);
    this.dbReady = true;
  }

  async _ensureReady() {
    if (!this.dbReady) {
      await this._initPromise;
    }
  }

  async getAll() {
    await this._ensureReady();
    const dbConfigs = await this.configDB.getAll();

    // 确保返回的是数组
    if (!Array.isArray(dbConfigs)) {
      console.error('[DEBUG] getAll 返回的不是数组:', typeof dbConfigs, dbConfigs);
      return [];
    }

    return dbConfigs.map(cfg => ({
      name: cfg.name,
      model: cfg.default_model
    }));
  }

  async get(name) {
    await this._ensureReady();
    const dbConfig = await this.configDB.getByName(name);
    if (!dbConfig) {
      throw new Error(`配置不存在: ${name}`);
    }
    return ConfigBuilder.buildConfig(dbConfig);
  }

  async exists(name) {
    await this._ensureReady();
    const config = await this.configDB.getByName(name);
    return !!config;
  }

  async getDefault() {
    await this._ensureReady();
    const config = await this.configDB.getDefault();
    if (config) {
      return config.name;
    }
    // 如果没有设置默认配置，返回第一个可用配置
    const all = await this.configDB.getAll();
    return all.length > 0 ? all[0].name : null;
  }

  async setDefault(name) {
    await this._ensureReady();
    this.configDB.setDefault(name);
    await this.gncDB.save();
  }

  async writeTempConfig(config) {
    const { tmpdir } = await import('os');
    const tmpFile = join(tmpdir(), `gnc-settings-${process.pid}.json`);
    await writeFile(tmpFile, JSON.stringify(config, null, 2), 'utf-8');

    return tmpFile;
  }

  close() {
    if (this._saveTimer) {
      clearInterval(this._saveTimer);
      this._saveTimer = null;
    }
    if (this.gncDB) {
      this.gncDB.close();
    }
  }
}
