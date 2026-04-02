// cli/src/services/gnc-db.mjs
import Database from 'better-sqlite3';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { existsSync, mkdirSync, readFileSync } from 'fs';
import { platform } from '../platform/index.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

export class GNCDB {
  constructor(dbPath = null) {
    if (dbPath) {
      this.db = new Database(dbPath);
    } else {
      const configDir = platform().getConfigDir();
      const dbDir = join(configDir, 'data');

      if (!existsSync(dbDir)) {
        mkdirSync(dbDir, { recursive: true });
      }

      this.db = new Database(join(dbDir, 'gnc.db'));
    }

    this.configurePerformance();
    this.setupRecovery();
    this.initializeTables();
  }

  configurePerformance() {
    this.db.pragma('journal_mode = WAL');
    this.db.pragma('synchronous = NORMAL');
    this.db.pragma('cache_size = -64000');
    this.db.pragma('temp_store = MEMORY');
    this.db.pragma('mmap_size = 30000000000');
    this.db.pragma('page_size = 4096');
  }

  setupRecovery() {
    try {
      this.db.pragma('wal_checkpoint(TRUNCATE)');
    } catch (error) {
      console.warn('[GNCDB] WAL checkpoint failed:', error.message);
      try {
        this.db.exec('VACUUM');
        console.log('[GNCDB] Database recovered successfully');
      } catch (recoveryError) {
        console.error('[GNCDB] Database recovery failed:', recoveryError.message);
        throw new Error('Failed to recover database');
      }
    }
    this.startCheckpointInterval();
  }

  startCheckpointInterval() {
    const CHECKPOINT_INTERVAL = 5 * 60 * 1000;

    this._checkpointTimer = setInterval(() => {
      try {
        this.db.pragma('wal_checkpoint(PASSIVE)');
      } catch (error) {
        console.warn('[GNCDB] Periodic checkpoint failed:', error.message);
      }
    }, CHECKPOINT_INTERVAL);
  }

  initializeTables() {
    const schemaPath = join(__dirname, '../../../web/server/src/db/gnc-schema.sql');
    try {
      const schema = readFileSync(schemaPath, 'utf-8');
      this.db.exec(schema);
    } catch (error) {
      console.error('[GNCDB] Schema load failed:', error.message);
      throw error;
    }
  }

  close() {
    if (this._checkpointTimer) {
      clearInterval(this._checkpointTimer);
    }
    if (this.db) {
      this.db.close();
    }
  }
}
