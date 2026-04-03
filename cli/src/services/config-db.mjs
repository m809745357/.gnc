// cli/src/services/config-db.mjs
import { randomUUID } from 'crypto';
import { getPool } from './mysql-pool.mjs';

export class ConfigDB {
  constructor(db) {
    this.db = db;
    this.pool = getPool();
  }

  async getAll() {
    const [rows] = await this.pool.execute(`
      SELECT id, name, display_name, website, default_model, created_at, updated_at
      FROM configs
      ORDER BY updated_at DESC
    `);
    return rows;
  }

  async getByName(name) {
    const [rows] = await this.pool.execute(
      'SELECT * FROM configs WHERE name = ?',
      [name]
    );
    return rows.length > 0 ? rows[0] : null;
  }

  async create(config) {
    await this.pool.execute(
      `INSERT INTO configs (
        id, name, display_name, website, auth_token, base_url,
        haiku_model, opus_model, sonnet_model, reasoning_model, default_model,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
      [
        config.id || randomUUID(),
        config.name,
        config.display_name,
        config.website || null,
        config.auth_token,
        config.base_url,
        config.haiku_model || null,
        config.opus_model || null,
        config.sonnet_model || null,
        config.reasoning_model || null,
        config.default_model
      ]
    );
  }

  async update(name, config) {
    await this.pool.execute(
      `UPDATE configs SET
        display_name = ?,
        website = ?,
        auth_token = ?,
        base_url = ?,
        haiku_model = ?,
        opus_model = ?,
        sonnet_model = ?,
        reasoning_model = ?,
        default_model = ?,
        updated_at = CURRENT_TIMESTAMP
       WHERE name = ?`,
      [
        config.display_name,
        config.website || null,
        config.auth_token,
        config.base_url,
        config.haiku_model || null,
        config.opus_model || null,
        config.sonnet_model || null,
        config.reasoning_model || null,
        config.default_model,
        name
      ]
    );
  }

  async delete(name) {
    await this.pool.execute(
      'DELETE FROM configs WHERE name = ?',
      [name]
    );
  }

  async setDefault(name) {
    await this.pool.execute(
      `INSERT INTO default_config (id, config_name, updated_at)
       VALUES (1, ?, CURRENT_TIMESTAMP)
       ON DUPLICATE KEY UPDATE
         config_name = VALUES(config_name),
         updated_at = VALUES(updated_at)`,
      [name]
    );
  }

  async getDefault() {
    const [rows] = await this.pool.execute(`
      SELECT c.* FROM configs c
      INNER JOIN default_config d ON c.name = d.config_name
    `);
    return rows.length > 0 ? rows[0] : null;
  }
}
