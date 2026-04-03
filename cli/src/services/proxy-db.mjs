// cli/src/services/proxy-db.mjs
import { GNCDB } from './gnc-db.mjs';

/**
 * 代理数据库类 - 复用 GNCDB
 * 所有 proxy 相关的表都已合并到 gnc.db 中
 */
export class ProxyDB {
  constructor() {
    this.gncDB = new GNCDB();
    this.db = null;
    this.dbReady = this._init();
    this._saveTimer = null;
  }

  async _init() {
    await this.gncDB.ready();
    this.db = this.gncDB.db;
  }

  async ready() {
    if (!this.db) {
      await this.dbReady;
    }
    return this;
  }

  async save() {
    await this.gncDB.save();
  }

  close() {
    this.gncDB.close();
  }
}
