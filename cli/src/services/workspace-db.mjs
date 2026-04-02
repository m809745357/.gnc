// cli/src/services/workspace-db.mjs
import { randomUUID } from 'crypto';

export class WorkspaceDB {
  constructor(db) {
    this.db = db;
  }

  getAll() {
    const stmt = this.db.prepare('SELECT * FROM workspaces ORDER BY updated_at DESC');
    return stmt.all();
  }

  getByPath(path) {
    const stmt = this.db.prepare('SELECT * FROM workspaces WHERE path = ?');
    return stmt.get(path);
  }

  getById(id) {
    const stmt = this.db.prepare('SELECT * FROM workspaces WHERE id = ?');
    return stmt.get(id);
  }

  create(workspace) {
    const stmt = this.db.prepare(`
      INSERT INTO workspaces (id, name, path, shell, description, config_name, is_active)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    return stmt.run(
      workspace.id || randomUUID(),
      workspace.name,
      workspace.path,
      workspace.shell || 'powershell',
      workspace.description || null,
      workspace.config_name || null,
      workspace.is_active || 0
    );
  }

  update(id, workspace) {
    const stmt = this.db.prepare(`
      UPDATE workspaces SET
        name = ?,
        shell = ?,
        description = ?,
        config_name = ?,
        updated_at = strftime('%s', 'now')
      WHERE id = ?
    `);
    return stmt.run(
      workspace.name,
      workspace.shell || 'powershell',
      workspace.description || null,
      workspace.config_name || null,
      id
    );
  }

  delete(id) {
    const stmt = this.db.prepare('DELETE FROM workspaces WHERE id = ?');
    return stmt.run(id);
  }

  setActive(id, isActive) {
    const stmt = this.db.prepare('UPDATE workspaces SET is_active = ? WHERE id = ?');
    return stmt.run(isActive ? 1 : 0, id);
  }

  getActive() {
    const stmt = this.db.prepare('SELECT * FROM workspaces WHERE is_active = 1');
    return stmt.all();
  }
}
