// cli/src/services/workspace-db.mjs
import { randomUUID } from 'crypto';
import { getPool } from './mysql-pool.mjs';

export class WorkspaceDB {
  constructor(db) {
    this.db = db;
    this.pool = getPool();
  }

  async getAll() {
    const [rows] = await this.pool.execute(
      'SELECT * FROM workspaces ORDER BY updated_at DESC'
    );
    return rows;
  }

  async getByPath(path) {
    const [rows] = await this.pool.execute(
      'SELECT * FROM workspaces WHERE path = ?',
      [path]
    );
    return rows.length > 0 ? rows[0] : null;
  }

  async getById(id) {
    const [rows] = await this.pool.execute(
      'SELECT * FROM workspaces WHERE id = ?',
      [id]
    );
    return rows.length > 0 ? rows[0] : null;
  }

  async create(workspace) {
    await this.pool.execute(
      `INSERT INTO workspaces (id, name, path, shell, description, config_name, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        workspace.id || randomUUID(),
        workspace.name,
        workspace.path,
        workspace.shell || 'powershell',
        workspace.description || null,
        workspace.config_name || null,
        workspace.is_active || 0
      ]
    );
  }

  async update(id, workspace) {
    await this.pool.execute(
      `UPDATE workspaces SET
        name = ?,
        shell = ?,
        description = ?,
        config_name = ?,
        updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [
        workspace.name,
        workspace.shell || 'powershell',
        workspace.description || null,
        workspace.config_name || null,
        id
      ]
    );
  }

  async delete(id) {
    await this.pool.execute(
      'DELETE FROM workspaces WHERE id = ?',
      [id]
    );
  }

  async setActive(id, isActive) {
    await this.pool.execute(
      'UPDATE workspaces SET is_active = ? WHERE id = ?',
      [isActive ? 1 : 0, id]
    );
  }

  async getActive() {
    const [rows] = await this.pool.execute(
      'SELECT * FROM workspaces WHERE is_active = 1'
    );
    return rows;
  }
}
