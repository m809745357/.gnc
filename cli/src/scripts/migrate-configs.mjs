#!/usr/bin/env node
/**
 * GNC 配置迁移脚本
 *
 * 用法: node cli/src/scripts/migrate-configs.mjs
 *
 * 此脚本将 ~/.gnc/configs/ 目录下的 JSON 配置文件
 * 迁移到 SQLite 数据库中。
 *
 * 注意：
 * - 脚本会跳过已存在的配置
 * - notifications.json 会被跳过
 * - 建议在运行前备份配置目录
 */
import { readFile, readdir } from 'fs/promises';
import { join } from 'path';
import { GNCDB } from '../services/gnc-db.mjs';
import { ConfigDB } from '../services/config-db.mjs';
import { platform } from '../platform/index.mjs';

// 辅助函数：从配置提取提供商ID
function extractProviderId(json) {
  const baseUrl = json.env?.ANTHROPIC_BASE_URL || '';
  if (baseUrl.includes('bigmodel.cn')) return 'glm';
  if (baseUrl.includes('openai.com')) return 'openai';
  if (baseUrl.includes('aliyuncs.com')) return 'bailian';
  if (baseUrl.includes('stepfun.com')) return 'stepfun';
  return 'custom';
}

// 辅助函数：生成显示名称
function generateDisplayName(json) {
  const model = json.model || json.env?.ANTHROPIC_MODEL || '';
  const provider = extractProviderId(json);
  const names = {
    'glm': '智谱 GLM',
    'openai': 'OpenAI',
    'bailian': '阿里百炼',
    'stepfun': 'StepFun'
  };
  return `${names[provider] || 'Custom'} ${model}`.trim();
}

// 辅助函数：提取官网
function extractWebsite(json) {
  const baseUrl = json.env?.ANTHROPIC_BASE_URL || '';
  try {
    const url = new URL(baseUrl);
    return `${url.protocol}//${url.host}`;
  } catch {
    return null;
  }
}

async function migrateConfigs() {
  const gncDB = new GNCDB();
  const configDB = new ConfigDB(gncDB.db);

  const configsDir = join(platform().getConfigDir(), 'configs');
  const files = await readdir(configsDir);

  console.log(`🔍 扫描配置目录: ${configsDir}`);

  let successCount = 0;
  let skipCount = 0;
  let errorCount = 0;

  for (const file of files) {
    if (!file.endsWith('.json')) continue;

    // 跳过非配置文件
    if (file === 'notifications.json') {
      console.log(`⏭️  跳过: ${file}`);
      skipCount++;
      continue;
    }

    try {
      const content = await readFile(join(configsDir, file), 'utf-8');
      const json = JSON.parse(content);

      const configName = file.replace('.json', '');

      // 检查是否已存在
      const existing = configDB.getByName(configName);
      if (existing) {
        console.log(`⚠️  已存在，跳过: ${configName}`);
        skipCount++;
        continue;
      }

      const config = {
        id: extractProviderId(json),
        name: configName,
        display_name: generateDisplayName(json),
        website: extractWebsite(json),
        auth_token: json.env?.ANTHROPIC_AUTH_TOKEN || '',
        base_url: json.env?.ANTHROPIC_BASE_URL || '',
        haiku_model: json.env?.ANTHROPIC_DEFAULT_HAIKU_MODEL || null,
        opus_model: json.env?.ANTHROPIC_DEFAULT_OPUS_MODEL || null,
        sonnet_model: json.env?.ANTHROPIC_DEFAULT_SONNET_MODEL || null,
        reasoning_model: json.env?.ANTHROPIC_REASONING_MODEL || null,
        default_model: json.model || json.env?.ANTHROPIC_MODEL || 'glm-4.7'
      };

      configDB.create(config);
      console.log(`✅ 已迁移: ${configName} (${config.display_name})`);
      successCount++;

    } catch (err) {
      console.error(`❌ 迁移失败: ${file}`, err.message);
      errorCount++;
    }
  }

  gncDB.close();

  console.log('\n📊 迁移统计:');
  console.log(`   成功: ${successCount}`);
  console.log(`   跳过: ${skipCount}`);
  console.log(`   失败: ${errorCount}`);
  console.log('\n✨ 迁移完成！');
}

migrateConfigs().catch(console.error);
