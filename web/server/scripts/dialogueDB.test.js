/**
 * Dialogue Database Service Tests
 */

// 已迁移到 MySQL，测试需要使用测试数据库
// TODO: 配置 MySQL 测试环境

const dialogueDB = require('./dialogueDB');

async function runTests() {
  console.log('Testing dialogueDB service...\n');
  console.log('NOTE: Tests paused - needs MySQL test database configuration\n');

  try {
    // TODO: 配置测试数据库连接
    // const testDbConfig = { ... };

    // Test 1: insertDialogue
    console.log('1. Testing insertDialogue:');
    const result1 = await dialogueDB.insertDialogue({
      content: '测试对话内容',
      workspace: 'test-workspace',
      workspace_id: 'ws-123',
      session_id: 'session-456',
      config_name: 'default'
    });
    console.log(`  Inserted dialogue ID: ${result1.lastInsertRowid}\n`);

    // Test 2: updateWordFrequency
    console.log('2. Testing updateWordFrequency:');
    await dialogueDB.updateWordFrequency(['测试', '对话', '测试']);
    await dialogueDB.updateWordFrequency(['关键词', '统计']);
    console.log(`  Word frequency updated\n`);

    // Test 3: getTopWords
    console.log('3. Testing getTopWords:');
    const topWords = await dialogueDB.getTopWords(10);
    console.log(`  Top words: ${topWords.map(w => `${w.word}(${w.frequency})`).join(', ')}\n`);

    // Test 4: getAllDialogues
    console.log('4. Testing getAllDialogues:');
    const dialogues = await dialogueDB.getAllDialogues({ limit: 10 });
    console.log(`  Total dialogues: ${dialogues.length}\n`);

    // Test 5: updateCommandStats
    console.log('5. Testing updateCommandStats:');
    await dialogueDB.updateCommandStats('/help', 'show help');
    await dialogueDB.updateCommandStats('/help');
    await dialogueDB.updateCommandStats('/test');
    console.log(`  Command stats updated\n`);

    // Test 6: getTopCommands
    console.log('6. Testing getTopCommands:');
    const commands = await dialogueDB.getTopCommands(10);
    console.log(`  Top commands: ${commands.map(c => `${c.command}(${c.frequency})`).join(', ')}\n`);

    // Test 7: getStatsOverview
    console.log('7. Testing getStatsOverview:');
    const stats = await dialogueDB.getStatsOverview();
    console.log(`  Stats: ${JSON.stringify(stats, null, 2)}\n`);

    console.log('All tests passed!');
  } catch (error) {
    console.error('Test failed:', error.message);
    console.error(error.stack);
  } finally {
    closeDB();
  }
}

runTests();
