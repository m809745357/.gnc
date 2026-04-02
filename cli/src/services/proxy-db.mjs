// cli/src/services/proxy-db.mjs
import Database from 'better-sqlite3';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { mkdirSync, existsSync, readFileSync } from 'fs';
import { platform } from '../platform/index.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

export class ProxyDB {
  constructor() {
    const configDir = platform().getConfigDir();
    const dbPath = join(configDir, 'data', 'proxy.db');

    // 确保数据目录存在（同步方式）
    const dataDir = join(configDir, 'data');
    if (!existsSync(dataDir)) {
      mkdirSync(dataDir, { recursive: true });
    }

    this.db = new Database(dbPath);
    this.configurePerformance();
    this.setupRecovery();
    this.initializeTables();
  }

  /**
   * 配置性能优化
   */
  configurePerformance() {
    this.db.pragma('journal_mode = WAL');
    this.db.pragma('synchronous = NORMAL');
    this.db.pragma('cache_size = -64000');
    this.db.pragma('temp_store = MEMORY');
    this.db.pragma('mmap_size = 30000000000');
    this.db.pragma('page_size = 4096');
  }

  /**
   * 设置恢复机制
   */
  setupRecovery() {
    try {
      this.db.pragma('wal_checkpoint(TRUNCATE)');
    } catch (error) {
      console.warn('[DB] WAL checkpoint failed, attempting recovery:', error.message);
      try {
        this.db.exec('VACUUM');
        console.log('[DB] Database recovered successfully');
      } catch (recoveryError) {
        console.error('[DB] Database recovery failed:', recoveryError.message);
        throw new Error('Failed to recover database');
      }
    }

    // 定期执行检查点
    this.startCheckpointInterval();
  }

  /**
   * 定期检查点
   */
  startCheckpointInterval() {
    const CHECKPOINT_INTERVAL = 5 * 60 * 1000; // 5分钟

    setInterval(() => {
      try {
        this.db.pragma('wal_checkpoint(PASSIVE)');
      } catch (error) {
        console.warn('[DB] Periodic checkpoint failed:', error.message);
      }
    }, CHECKPOINT_INTERVAL);
  }

  /**
   * 初始化表
   */
  initializeTables() {
    // 使用相对于当前文件的路径查找 schema
    const schemaPath = join(__dirname, '../../../web/server/src/db/proxy-schema.sql');

    try {
      const schema = readFileSync(schemaPath, 'utf-8');
      this.db.exec(schema);
    } catch (error) {
      console.error('[DB] Failed to load schema:', error.message);
    }
  }

  /**
   * 关闭数据库连接
   */
  close() {
    if (this.db) {
      this.db.close();
    }
  }
}
