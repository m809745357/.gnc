# MySQL 迁移回滚计划

**日期**: 2026-04-03
**迁移版本**: commit 0948647

## 回滚步骤

如果需要回滚到 SQLite 版本：

### 1. 恢复代码

```bash
cd D:/GenericNodeConsole
git checkout <commit-before-migration>
# 或使用特定的 commit
git checkout master~10  # 回退约 10 个 commits
```

### 2. 恢复依赖

```bash
cd web/server
npm uninstall mysql2 dotenv
npm install sql.js@^1.8.0
```

### 3. 恢复数据库文件

```bash
# 从最新的备份恢复
cp ~/.gnc/data/gnc.db.backup.20260403_013130 ~/.gnc/data/gnc.db

# 或者从 .bak 文件恢复
cp web/server/src/db/sqlite.js.bak web/server/src/db/sqlite.js
```

### 4. 重启服务

```bash
cd web/server
npm start
```

## 迁移前后的 commit 历史

- **迁移前最后一个 commit**: `46b618e` (docs: add SQLite storage migration guide)
- **迁移完成 commit**: `a3be611` (chore: backup old SQLite files and update MySQL documentation)

## 重要文件位置

- **SQLite 备份**: `~/.gnc/data/gnc.db.backup.*`
- **旧代码备份**: `web/server/src/db/*.bak`
- **MySQL 环境配置**: `web/server/.env`

## 风险评估

- **数据丢失风险**: 低（已创建备份）
- **代码回滚复杂度**: 中（需要恢复约 10 个 commits）
- **服务中断时间**: 5-10 分钟
