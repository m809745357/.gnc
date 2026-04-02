const { readSQLite } = require('./sqlite-reader');
const db = require('../mysql');
const fs = require('fs');
const path = require('path');

/**
 * 迁移 SQLite 数据到 MySQL
 * @param {string} sqlitePath - SQLite 数据库路径
 * @returns {object} 迁移结果
 */
async function migrateToMySQL(sqlitePath) {
  console.log(`Reading SQLite database: ${sqlitePath}`);
  const sqliteData = await readSQLite(sqlitePath);

  const results = {
    success: true,
    migrated: {},
    failed: [],
    errors: []
  };

  try {
    // 迁移 configs 表
    if (sqliteData.configs && sqliteData.configs.length > 0) {
      console.log(`Migrating ${sqliteData.configs.length} configs...`);
      for (const row of sqliteData.configs) {
        try {
          await db.insert('configs', {
            id: row.id,
            name: row.name,
            display_name: row.display_name,
            website: row.website,
            auth_token: row.auth_token,
            base_url: row.base_url,
            haiku_model: row.haiku_model,
            opus_model: row.opus_model,
            sonnet_model: row.sonnet_model,
            reasoning_model: row.reasoning_model,
            default_model: row.default_model
          });
        } catch (e) {
          results.failed.push({ table: 'configs', id: row.id, error: e.message });
        }
      }
      results.migrated.configs = sqliteData.configs.length - results.failed.filter(f => f.table === 'configs').length;
    }

    // 迁移 default_config 表
    if (sqliteData.default_config && sqliteData.default_config.length > 0) {
      console.log(`Migrating default_config...`);
      const row = sqliteData.default_config[0];
      try {
        await db.execute(
          'INSERT INTO default_config (id, config_name) VALUES (1, ?) ON DUPLICATE KEY UPDATE config_name = ?',
          [row.config_name, row.config_name]
        );
        results.migrated.default_config = 1;
      } catch (e) {
        results.errors.push({ table: 'default_config', error: e.message });
      }
    }

    // 迁移 workspaces 表
    if (sqliteData.workspaces && sqliteData.workspaces.length > 0) {
      console.log(`Migrating ${sqliteData.workspaces.length} workspaces...`);
      for (const row of sqliteData.workspaces) {
        try {
          await db.insert('workspaces', {
            id: row.id,
            name: row.name,
            path: row.path,
            shell: row.shell,
            description: row.description,
            config_name: row.config_name,
            is_active: row.is_active
          });
        } catch (e) {
          results.failed.push({ table: 'workspaces', id: row.id, error: e.message });
        }
      }
      results.migrated.workspaces = sqliteData.workspaces.length - results.failed.filter(f => f.table === 'workspaces').length;
    }

    // 迁移 token_usage 表
    if (sqliteData.token_usage && sqliteData.token_usage.length > 0) {
      console.log(`Migrating ${sqliteData.token_usage.length} token_usage records...`);
      const batchSize = 100;
      for (let i = 0; i < sqliteData.token_usage.length; i += batchSize) {
        const batch = sqliteData.token_usage.slice(i, i + batchSize);
        for (const row of batch) {
          try {
            await db.insert('token_usage', {
              workspace_id: row.workspace_id,
              config_name: row.config_name,
              model_name: row.model_name,
              session_id: row.session_id,
              input_tokens: row.input_tokens || 0,
              output_tokens: row.output_tokens || 0,
              total_tokens: row.total_tokens || 0,
              estimated_cost: row.estimated_cost || 0,
              event_type: row.event_type
            });
          } catch (e) {
            results.failed.push({ table: 'token_usage', id: row.id, error: e.message });
          }
        }
      }
      results.migrated.token_usage = sqliteData.token_usage.length - results.failed.filter(f => f.table === 'token_usage').length;
    }

    // 迁移 daily_stats 表
    if (sqliteData.daily_stats && sqliteData.daily_stats.length > 0) {
      console.log(`Migrating ${sqliteData.daily_stats.length} daily_stats records...`);
      for (const row of sqliteData.daily_stats) {
        try {
          await db.insert('daily_stats', {
            date: row.date,
            config_name: row.config_name,
            input_tokens: row.input_tokens || 0,
            output_tokens: row.output_tokens || 0,
            total_tokens: row.total_tokens || 0,
            estimated_cost: row.estimated_cost || 0,
            sessions_count: row.sessions_count || 0
          });
        } catch (e) {
          results.failed.push({ table: 'daily_stats', id: row.id, error: e.message });
        }
      }
      results.migrated.daily_stats = sqliteData.daily_stats.length - results.failed.filter(f => f.table === 'daily_stats').length;
    }

    // 迁移 budget_settings 表
    if (sqliteData.budget_settings && sqliteData.budget_settings.length > 0) {
      console.log(`Migrating ${sqliteData.budget_settings.length} budget_settings...`);
      for (const row of sqliteData.budget_settings) {
        try {
          await db.insert('budget_settings', {
            config_name: row.config_name,
            period: row.period,
            token_limit: row.token_limit,
            cost_limit: row.cost_limit,
            alert_threshold: row.alert_threshold || 0.8,
            is_enabled: row.is_enabled
          });
        } catch (e) {
          results.failed.push({ table: 'budget_settings', id: row.id, error: e.message });
        }
      }
      results.migrated.budget_settings = sqliteData.budget_settings.length - results.failed.filter(f => f.table === 'budget_settings').length;
    }

    // 迁移 dialogues 表
    if (sqliteData.dialogues && sqliteData.dialogues.length > 0) {
      console.log(`Migrating ${sqliteData.dialogues.length} dialogues...`);
      const batchSize = 100;
      for (let i = 0; i < sqliteData.dialogues.length; i += batchSize) {
        const batch = sqliteData.dialogues.slice(i, i + batchSize);
        for (const row of batch) {
          try {
            await db.insert('dialogues', {
              content: row.content,
              workspace: row.workspace,
              workspace_id: row.workspace_id,
              session_id: row.session_id,
              config_name: row.config_name
            });
          } catch (e) {
            results.failed.push({ table: 'dialogues', id: row.id, error: e.message });
          }
        }
      }
      results.migrated.dialogues = sqliteData.dialogues.length - results.failed.filter(f => f.table === 'dialogues').length;
    }

    // 迁移 word_frequency 表
    if (sqliteData.word_frequency && sqliteData.word_frequency.length > 0) {
      console.log(`Migrating ${sqliteData.word_frequency.length} word_frequency records...`);
      for (const row of sqliteData.word_frequency) {
        try {
          await db.insert('word_frequency', {
            word: row.word,
            frequency: row.frequency
          });
        } catch (e) {
          // 忽略重复词错误
          if (!e.message.includes('Duplicate')) {
            results.failed.push({ table: 'word_frequency', word: row.word, error: e.message });
          }
        }
      }
      results.migrated.word_frequency = sqliteData.word_frequency.length - results.failed.filter(f => f.table === 'word_frequency').length;
    }

    // 迁移 commands 表
    if (sqliteData.commands && sqliteData.commands.length > 0) {
      console.log(`Migrating ${sqliteData.commands.length} commands...`);
      for (const row of sqliteData.commands) {
        try {
          await db.insert('commands', {
            command: row.command,
            args: row.args,
            frequency: row.frequency
          });
        } catch (e) {
          // 忽略重复命令错误
          if (!e.message.includes('Duplicate')) {
            results.failed.push({ table: 'commands', command: row.command, error: e.message });
          }
        }
      }
      results.migrated.commands = sqliteData.commands.length - results.failed.filter(f => f.table === 'commands').length;
    }

  } catch (error) {
    results.success = false;
    results.errors.push({ fatal: error.message });
  }

  return results;
}

/**
 * 验证迁移结果
 * @param {string} sqlitePath - SQLite 数据库路径
 * @returns {object} 验证结果
 */
async function verifyMigration(sqlitePath) {
  const sqliteData = await readSQLite(sqlitePath);
  const results = {};

  for (const table of Object.keys(sqliteData)) {
    try {
      const mysqlCount = await db.queryOne(`SELECT COUNT(*) as count FROM ${table}`);
      const sqliteCount = sqliteData[table].length;
      results[table] = {
        sqlite: sqliteCount,
        mysql: mysqlCount.count,
        match: sqliteCount === mysqlCount.count
      };
    } catch (e) {
      results[table] = {
        sqlite: sqliteData[table].length,
        mysql: 'ERROR',
        match: false,
        error: e.message
      };
    }
  }

  return results;
}

// CLI 入口
if (require.main === module) {
  const args = process.argv.slice(2);
  const sqlitePath = args[0] || path.join(require('os').homedir(), '.gnc', 'data', 'gnc.db');

  migrateToMySQL(sqlitePath)
    .then(async (result) => {
      console.log('\n=== Migration Complete ===');
      console.log('Migrated:', result.migrated);
      if (result.failed.length > 0) {
        console.log('Failed:', result.failed.length);
        result.failed.forEach(f => console.log(`  - ${f.table}: ${f.error}`));
      }
      if (result.errors.length > 0) {
        console.log('Errors:', result.errors);
      }

      console.log('\n=== Verifying Migration ===');
      const verification = await verifyMigration(sqlitePath);
      console.log('Verification:', verification);

      process.exit(result.success ? 0 : 1);
    })
    .catch(error => {
      console.error('Migration failed:', error);
      process.exit(1);
    });
}

module.exports = { migrateToMySQL, verifyMigration };
