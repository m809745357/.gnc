# MySQL 数据库迁移设计文档

**日期**: 2026-04-03
**作者**: AI Assistant
**状态**: 设计阶段

## 1. 背景

当前 GNC 系统使用 SQLite (sql.js) 作为数据库，存在以下问题：
- **数据不一致**: sql.js 是内存型数据库，需要手动 `saveDB()` 持久化，进程崩溃时可能丢失数据
- **多实例同步**: 多个模块访问同一文件时可能出现数据不一致
- **性能限制**: 没有连接池，并发性能较差

## 2. 目标

迁移到 MySQL 数据库，实现：
- **数据一致性**: ACID 特性保证
- **高并发支持**: 连接池提升性能
- **统一访问层**: 简洁的 DB API
- **平滑迁移**: 保留现有数据

## 3. 架构设计

```
┌─────────────────────────────────────────────────────────┐
│                      Web Server                         │
├─────────────────────────────────────────────────────────┤
│  ┌──────────────┐         ┌──────────────┐            │
│  │   Routes     │────────▶│   Services    │            │
│  │ (config.js)  │         │ (stats.js)   │            │
│  │ (workspace)  │         │ (budget.js)  │            │
│  │ (stats.js)   │         │ (dialogueDB) │            │
│  └──────────────┘         └───────┬──────┘            │
│                                     │                   │
│                                     ▼                   │
│                         ┌──────────────────┐           │
│                         │   统一 DB 层      │           │
│                         │  (db/mysql.js)   │           │
│                         │  - pool          │           │
│                         │  - query()       │           │
│                         │  - insert()      │           │
│                         │  - update()      │           │
│                         │  - transaction() │           │
│                         └─────────┬────────┘           │
└───────────────────────────────────┼─────────────────────┘
                                    │
                                    ▼
                         ┌────────────────────┐
                         │  MySQL 服务器       │
                         │  - gnc_database    │
                         │  - configs         │
                         │  - workspaces      │
                         │  - token_usage     │
                         │  - ...             │
                         └────────────────────┘
```

## 4. 目录结构

```
web/server/src/
├── db/
│   ├── mysql.js              # 新：统一 MySQL DB 层
│   ├── pool.js               # 新：连接池配置
│   ├── schema/
│   │   ├── 001_create_base_tables.sql      # 基础表
│   │   ├── 002_create_proxy_tables.sql     # 代理相关表
│   │   ├── 003_create_stats_tables.sql     # 统计相关表
│   │   ├── 004_create_dialogue_tables.sql   # 对话统计表
│   │   └── 005_create_indexes.sql          # 索引
│   ├── migrate/
│   │   ├── sqlite-reader.js     # 读取 SQLite 数据
│   │   └── migrate-to-mysql.js  # 迁移脚本
│   ├── gnc-schema.sql          # 旧：保留（迁移后可删除）
│   └── proxy-schema.sql        # 旧：保留（迁移后可删除）
├── config/
│   └── database.js             # 新：数据库配置
└── ...（其他保持不变）
```

## 5. 核心 DB 层 API

**`db/mysql.js` - 统一数据库层**

```javascript
const db = {
  // 查询多行
  query: async (sql, params) => ResultSet[],

  // 查询单行
  queryOne: async (sql, params) => Row|null,

  // 插入并返回 ID
  insert: async (table, data) => insertId,

  // 更新
  update: async (table, data, where) => affectedRows,

  // 删除
  delete: async (table, where) => affectedRows,

  // 执行任意 SQL
  execute: async (sql, params) => ResultSet,

  // 事务支持
  transaction: async (callback) => result,

  // 连接池状态
  pool: {
    getStatus: () => PoolStatus,
    close: () => Promise
  }
}
```

**使用示例：**

```javascript
// 简洁插入
const id = await db.insert('token_usage', {
  workspace_id, config_name, model_name,
  input_tokens: 100, output_tokens: 50
});

// 复杂查询
const results = await db.query(
  'SELECT * FROM token_usage WHERE config_name = ? ORDER BY timestamp DESC LIMIT ?',
  [configName, 100]
);

// 事务
await db.transaction(async (conn) => {
  await conn.execute('INSERT INTO ...', [...]);
  await conn.execute('UPDATE ...', [...]);
});
```

## 6. Schema 变化

**SQLite → MySQL 语法映射：**

| SQLite 语法 | MySQL 语法 | 说明 |
|------------|-----------|------|
| `INTEGER PRIMARY KEY AUTOINCREMENT` | `INT PRIMARY KEY AUTO_INCREMENT` | 自增主键 |
| `TEXT` | `TEXT` 或 `VARCHAR(n)` | 字符串类型 |
| `DATETIME DEFAULT CURRENT_TIMESTAMP` | `TIMESTAMP DEFAULT CURRENT_TIMESTAMP` | 时间戳 |
| `strftime('%s', 'now')` | `UNIX_TIMESTAMP()` | Unix 时间戳 |
| `last_insert_rowid()` | `LAST_INSERT_ID()` | 最后插入 ID |

**表结构示例：**

```sql
CREATE TABLE IF NOT EXISTS configs (
  id VARCHAR(36) NOT NULL PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE,
  display_name VARCHAR(200) NOT NULL,
  website VARCHAR(500),
  auth_token TEXT NOT NULL,
  base_url VARCHAR(500) NOT NULL,
  haiku_model VARCHAR(100),
  opus_model VARCHAR(100),
  sonnet_model VARCHAR(100),
  reasoning_model VARCHAR(100),
  default_model VARCHAR(100) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_configs_name (name),
  INDEX idx_configs_updated (updated_at DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

## 7. 数据迁移

**迁移流程：**

1. **读取 SQLite 数据**: 从 `gnc.db` 读取所有表数据
2. **转换数据格式**: 将 SQLite 格式转换为 MySQL 格式
3. **批量写入 MySQL**: 使用批量插入提升性能
4. **验证一致性**: 对比源数据与目标数据
5. **生成报告**: 输出迁移结果

**迁移命令：**

```bash
# 直接运行
node scripts/migrate-to-mysql.js

# 指定源文件
node scripts/migrate-to-mysql.js --source ~/.gnc/data/gnc.db

# 干运行（不写入）
node scripts/migrate-to-mysql.js --dry-run
```

## 8. 配置管理

**`config/database.js`**:

```javascript
module.exports = {
  host: process.env.MYSQL_HOST || 'localhost',
  port: parseInt(process.env.MYSQL_PORT) || 3306,
  user: process.env.MYSQL_USER || 'gnc_user',
  password: process.env.MYSQL_PASSWORD || '',
  database: process.env.MYSQL_DATABASE || 'gnc_database',

  pool: {
    connectionLimit: 10,
    queueLimit: 0,
    waitForConnections: true
  }
};
```

## 9. 依赖变更

**新增依赖：**
- `mysql2` - MySQL 客户端

**移除依赖：**
- `sql.js` - SQLite WASM 实现

## 10. 服务层改动

**需要修改的文件：**
- `services/dialogueDB.js` - 更新导入和 API 调用
- `services/stats.js` - 更新 SQL 语法
- `services/budget.js` - 更新 SQL 语法
- `routes/config.js` - 更新导入
- `routes/workspace.js` - 更新导入
- `routes/stats.js` - 更新导入
- `routes/dialogueStats.js` - 更新导入

## 11. 测试策略

1. **单元测试**: 测试新 DB 层的各个 API
2. **集成测试**: 测试迁移脚本
3. **回归测试**: 确保所有 API 端点正常工作
4. **性能测试**: 对比迁移前后的性能

## 12. 回滚计划

如果迁移失败：
1. 保留 `gnc.db` 作为备份
2. 使用 Git 回退代码
3. 恢复环境变量配置

## 13. 后续优化

- [ ] 添加读写分离（主从复制）
- [ ] 添加查询缓存
- [ ] 优化慢查询
- [ ] 定期备份策略
