// cli/src/services/config-db.mjs
import { randomUUID } from 'crypto';

export class ConfigDB {
  constructor(db) {
    this.db = db;
  }

  getAll() {
    const stmt = this.db.prepare(`
      SELECT id, name, display_name, website, default_model, created_at, updated_at
      FROM configs
      ORDER BY updated_at DESC
    `);
    return stmt.all();
  }

  getByName(name) {
    const stmt = this.db.prepare('SELECT * FROM configs WHERE name = ?');
    return stmt.get(name);
  }

  create(config) {
    const stmt = this.db.prepare(`
      INSERT INTO configs (
        id, name, display_name, website, auth_token, base_url,
        haiku_model, opus_model, sonnet_model, reasoning_model, default_model
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    return stmt.run(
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
    );
  }

  update(name, config) {
    const stmt = this.db.prepare(`
      UPDATE configs SET
        display_name = ?,
        website = ?,
        auth_token = ?,
        base_url = ?,
        haiku_model = ?,
        opus_model = ?,
        sonnet_model = ?,
        reasoning_model = ?,
        default_model = ?,
        updated_at = strftime('%s', 'now')
      WHERE name = ?
    `);
    return stmt.run(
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
    );
  }

  delete(name) {
    const stmt = this.db.prepare('DELETE FROM configs WHERE name = ?');
    return stmt.run(name);
  }

  setDefault(name) {
    const stmt = this.db.prepare(`
      INSERT OR REPLACE INTO default_config (id, config_name, updated_at)
      VALUES (1, ?, strftime('%s', 'now'))
    `);
    return stmt.run(name);
  }

  getDefault() {
    const stmt = this.db.prepare(`
      SELECT c.* FROM configs c
      INNER JOIN default_config d ON c.name = d.config_name
    `);
    return stmt.get();
  }
}
