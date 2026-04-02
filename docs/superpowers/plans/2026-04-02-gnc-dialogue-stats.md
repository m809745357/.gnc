# GNC 对话统计分析功能实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**目标：** 为 GNC 配置管理系统添加对话统计分析功能，通过 Claude Code hooks 捕获用户输入，使用 SQLite 存储数据，在 Web 管理后台展示词云图、频率排行榜和时间趋势图。

**架构：** Hook (PowerShell) → Express API → 文本分析服务 (nodejieba) → SQLite (sql.js) → Vue 前端 (ECharts + wordcloud2.js)

**技术栈：** sql.js, nodejieba, Express, Vue 3, ECharts, wordcloud2.js

---

## 文件结构概览

### 后端文件

| 文件 | 操作 | 职责 |
|------|------|------|
| `web/server/src/db/sqlite.js` | 修改 | 添加对话统计表初始化和版本管理 |
| `web/server/src/utils/textAnalyzer.js` | 创建 | 中文分词、关键词提取、指令识别 |
| `web/server/src/services/dialogueDB.js` | 创建 | 对话数据 CRUD 操作 |
| `web/server/src/routes/dialogue-stats.js` | 创建 | API 路由定义 |
| `web/server/src/index.js` | 修改 | 注册新路由 |

### 前端文件

| 文件 | 操作 | 职责 |
|------|------|------|
| `web/client/src/router.js` | 修改 | 添加对话统计路由 |
| `web/client/src/api/dialogueStats.js` | 创建 | API 调用封装 |
| `web/client/src/views/DialogueStats.vue` | 创建 | 主页面容器 |
| `web/client/src/components/WordCloud.vue` | 创建 | 词云可视化组件 |
| `web/client/src/components/TrendChart.vue` | 创建 | 趋势图组件 |
| `web/client/src/components/FreqRanking.vue` | 创建 | 排行榜组件 |
| `web/client/src/App.vue` | 修改 | 添加导航链接 |

### Hook 文件

| 文件 | 操作 | 职责 |
|------|------|------|
| `hooks/dialogue-tracker-hook.ps1` | 创建 | 捕获用户输入并发送到后端 API |

### 测试文件

| 文件 | 操作 | 职责 |
|------|------|------|
| `web/server/tests/dialogue-stats.test.js` | 创建 | API 测试 |
| `web/server/tests/textAnalyzer.test.js` | 创建 | 文本分析测试 |

---

## 阶段一：后端数据库层

### Task 1: 扩展数据库初始化（添加对话统计表）

**文件：**
- 修改: `web/server/src/db/sqlite.js`

- [ ] **Step 1: 在文件顶部添加常量**

```javascript
// 在 "const initSqlJs = require('sql.js');" 后添加
const DIALOGUE_STATS_VERSION = 1;
```

- [ ] **Step 2: 创建对话统计表初始化函数**

```javascript
// 在文件末尾、module.exports 之前添加
async function createDialogueStatsTables() {
  // 数据库版本表
  await run(`CREATE TABLE IF NOT EXISTS db_version (
    key TEXT PRIMARY KEY,
    version INTEGER
  )`);

  // 对话记录表
  await run(`CREATE TABLE IF NOT EXISTS dialogues (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    content TEXT NOT NULL,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    workspace TEXT,
    workspace_id TEXT,
    session_id TEXT,
    config_name TEXT
  )`);

  // 词语频率表
  await run(`CREATE TABLE IF NOT EXISTS word_frequency (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    word TEXT NOT NULL UNIQUE,
    frequency INTEGER DEFAULT 1,
    last_seen DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  // 关键词表
  await run(`CREATE TABLE IF NOT EXISTS keywords (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    keyword TEXT NOT NULL,
    weight REAL,
    dialogue_id INTEGER,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (dialogue_id) REFERENCES dialogues(id)
  )`);

  // 指令统计表
  await run(`CREATE TABLE IF NOT EXISTS commands (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    command TEXT NOT NULL,
    args TEXT,
    frequency INTEGER DEFAULT 1,
    last_used DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  // 创建索引
  try {
    await run('CREATE INDEX IF NOT EXISTS idx_dialogues_timestamp ON dialogues(timestamp)');
  } catch (e) { /* ignore */ }
  try {
    await run('CREATE INDEX IF NOT EXISTS idx_dialogues_session ON dialogues(session_id)');
  } catch (e) { /* ignore */ }
}
```

- [ ] **Step 3: 在 initDB 函数中添加版本检查**

```javascript
// 在 "return db;" 之前添加
  // 检查对话统计表版本
  const versionResult = await query(
    "SELECT version FROM db_version WHERE key = 'dialogue_stats'"
  );

  const currentVersion = versionResult.length > 0 ? versionResult[0].version : 0;

  if (currentVersion < DIALOGUE_STATS_VERSION) {
    await createDialogueStatsTables();
    await run(
      "INSERT OR REPLACE INTO db_version (key, version) VALUES (?, ?)",
      ['dialogue_stats', DIALOGUE_STATS_VERSION]
    );
  }
```

找到 `initDB` 函数中 "return db;" 之前的合适位置插入上述代码。

- [ ] **Step 4: 导出新增函数**

```javascript
// 在 module.exports 中添加
  createDialogueStatsTables,
```

- [ ] **Step 5: 提交**

```bash
git add web/server/src/db/sqlite.js
git commit -m "feat(db): add dialogue stats tables to sqlite initialization"
```

---

### Task 2: 创建文本分析服务

**文件：**
- 创建: `web/server/src/utils/textAnalyzer.js`
- 创建: `web/server/data/userdict.txt`
- 测试: `web/server/tests/textAnalyzer.test.js`

- [ ] **Step 1: 创建用户词典文件（可选）**

```bash
# 创建数据目录
mkdir -p web/server/data

# 创建用户词典
cat > web/server/data/userdict.txt << 'EOF'
# GNC 专业术语词典
GNC配置
对话统计
Token统计
EOF
```

- [ ] **Step 2: 创建测试文件（TDD 先写测试）**

```javascript
// web/server/tests/textAnalyzer.test.js
const TextAnalyzer = require('../src/utils/textAnalyzer');

describe('TextAnalyzer', () => {
  let analyzer;

  beforeAll(() => {
    analyzer = new TextAnalyzer();
  });

  describe('tokenize', () => {
    test('should split Chinese text into words', () => {
      const text = '查看配置文件';
      const words = analyzer.tokenize(text);
      expect(Array.isArray(words)).toBe(true);
      expect(words.length).toBeGreaterThan(0);
    });

    test('should filter stop words', () => {
      const text = '这是一个测试';
      const words = analyzer.tokenize(text);
      expect(words).not.toContain('是');
      expect(words).not.toContain('的');
    });
  });

  describe('extractKeywords', () => {
    test('should extract keywords with weights', () => {
      const text = '查看配置文件，更新配置';
      const keywords = analyzer.extractKeywords(text, 5);
      expect(Array.isArray(keywords)).toBe(true);
      if (keywords.length > 0) {
        expect(keywords[0]).toHaveProperty('word');
        expect(keywords[0]).toHaveProperty('weight');
      }
    });
  });

  describe('extractCommands', () => {
    test('should extract slash commands', () => {
      const text = '请帮我 /commit 这个提交';
      const commands = analyzer.extractCommands(text);
      expect(Array.isArray(commands)).toBe(true);
      expect(commands).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ command: 'commit' })
        ])
      );
    });

    test('should extract commands with arguments', () => {
      const text = '/superpowers:brainstorming 分析对话';
      const commands = analyzer.extractCommands(text);
      const cmd = commands.find(c => c.command === 'superpowers:brainstorming');
      expect(cmd).toBeDefined();
      expect(cmd.args).toContain('分析对话');
    });
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

```bash
cd web/server
npm test -- tests/textAnalyzer.test.js
```

预期: FAIL - "Cannot find module '../src/utils/textAnalyzer'"

- [ ] **Step 3: 创建文本分析服务实现**

```javascript
// web/server/src/utils/textAnalyzer.js
const nodejieba = require('nodejieba');
const { getDataDir } = require('../db/sqlite');
const path = require('path');

// 中文停用词列表
const STOP_WORDS = new Set([
  '的', '了', '在', '是', '我', '有', '和', '就', '不', '人', '都', '一',
  '一个', '上', '也', '很', '到', '说', '要', '去', '你', '会', '着', '没有',
  '看', '好', '自己', '这'
]);

class TextAnalyzer {
  constructor() {
    // 初始化结巴分词
    try {
      const userDictPath = path.join(getDataDir(), 'userdict.txt');
      if (require('fs').existsSync(userDictPath)) {
        nodejieba.load({ userDict: userDictPath });
      }
    } catch (e) {
      // 使用默认词典
    }
  }

  /**
   * 中文分词并过滤停用词
   * @param {string} text - 输入文本
   * @returns {string[]} 词语数组
   */
  tokenize(text) {
    if (!text || typeof text !== 'string') {
      return [];
    }

    // 使用结巴分词
    const words = nodejieba.cut(text);

    // 过滤停用词和单字符词（除数字和字母）
    return words
      .filter(word => word && word.trim().length > 0)
      .filter(word => !STOP_WORDS.has(word))
      .filter(word => {
        // 保留有意义的词：中文、英文单词、数字
        return /[\u4e00-\u9fa5]{2,}/.test(word) ||
               /[a-zA-Z]{2,}/.test(word) ||
               /\d+/.test(word);
      });
  }

  /**
   * 提取关键词（TF-IDF）
   * @param {string} text - 输入文本
   * @param {number} topN - 返回前 N 个关键词
   * @returns {Array<{word: string, weight: number}>} 关键词数组
   */
  extractKeywords(text, topN = 20) {
    if (!text || typeof text !== 'string') {
      return [];
    }

    try {
      const keywords = nodejieba.extract(text, topN);
      return keywords.map(k => ({
        word: k.word,
        weight: k.weight
      }));
    } catch (e) {
      return [];
    }
  }

  /**
   * 提取指令（以 / 开头的命令）
   * @param {string} text - 输入文本
   * @returns {Array<{command: string, args: string}>} 指令数组
   */
  extractCommands(text) {
    if (!text || typeof text !== 'string') {
      return [];
    }

    const commands = [];
    // 匹配 /command 或 /command:subcommand 格式
    const commandRegex = /\/([a-zA-Z0-9:]+)(?:\s+(.+?))?(?=\s\/|$)/g;

    let match;
    while ((match = commandRegex.exec(text)) !== null) {
      commands.push({
        command: match[1],
        args: match[2] ? match[2].trim() : ''
      });
    }

    return commands;
  }
}

module.exports = TextAnalyzer;
```

- [ ] **Step 4: 运行测试**

```bash
cd web/server
npm test -- tests/textAnalyzer.test.js
```

预期: PASS

- [ ] **Step 5: 提交**

```bash
git add web/server/src/utils/textAnalyzer.js web/server/tests/textAnalyzer.test.js
git commit -m "feat(textAnalyzer): add Chinese text analysis service with nodejieba"
```

---

### Task 3: 创建对话数据库服务

**文件：**
- 创建: `web/server/src/services/dialogueDB.js`
- 测试: `web/server/tests/dialogueDB.test.js`

- [ ] **Step 1: 编写测试**

```javascript
// web/server/tests/dialogueDB.test.js
const DialogueDB = require('../src/services/dialogueDB');
const { initDB, closeDB } = require('../src/db/sqlite');

describe('DialogueDB', () => {
  let db;

  beforeAll(async () => {
    await initDB(':memory:');
    db = new DialogueDB();
  });

  afterAll(() => {
    closeDB();
  });

  afterEach(() => {
    // 清理测试数据
  });

  describe('insertDialogue', () => {
    test('should insert dialogue and update word frequency', async () => {
      const data = {
        content: '查看配置文件',
        timestamp: Date.now(),
        workspace: '/test',
        workspace_id: '/test',
        session_id: 'test-session',
        config_name: 'test-config',
        words: ['查看', '配置', '文件'],
        keywords: [{word: '配置', weight: 0.8}],
        commands: []
      };

      const result = await db.insertDialogue(data);
      expect(result).toHaveProperty('id');
      expect(result).toHaveProperty('wordsProcessed');
    });

    test('should update existing word frequency', async () => {
      const data1 = {
        content: '测试配置',
        words: ['配置'],
        keywords: [],
        commands: []
      };
      await db.insertDialogue(data1);

      const data2 = {
        content: '更新配置',
        words: ['配置'],
        keywords: [],
        commands: []
      };
      await db.insertDialogue(data2);

      const topWords = await db.getTopWords(10);
      const configWord = topWords.find(w => w.word === '配置');
      expect(configWord.frequency).toBe(2);
    });
  });

  describe('getTopWords', () => {
    test('should return words sorted by frequency', async () => {
      const result = await db.getTopWords(10);
      expect(Array.isArray(result)).toBe(true);
      if (result.length > 1) {
        expect(result[0].frequency).toBeGreaterThanOrEqual(result[1].frequency);
      }
    });
  });

  describe('getSummary', () => {
    test('should return summary statistics', async () => {
      const result = await db.getSummary();
      expect(result).toHaveProperty('totalDialogues');
      expect(result).toHaveProperty('uniqueWords');
    });
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

```bash
cd web/server
npm test -- tests/dialogueDB.test.js
```

预期: FAIL - "Cannot find module '../src/services/dialogueDB'"

- [ ] **Step 3: 创建数据库服务实现**

```javascript
// web/server/src/services/dialogueDB.js
const { query, run, getDB, getDataDir, saveDB, log } = require('../db/sqlite');
const fs = require('fs');
const path = require('path');

class DialogueDB {
  /**
   * 插入对话记录
   * @param {object} data - 对话数据
   * @returns {object} 插入结果
   */
  async insertDialogue(data) {
    const {
      content,
      timestamp = Date.now(),
      workspace,
      workspace_id,
      session_id,
      config_name,
      words = [],
      keywords = [],
      commands = []
    } = data;

    const db = await getDB();

    // 1. 插入对话记录
    const dialogueResult = await run(
      `INSERT INTO dialogues (content, timestamp, workspace, workspace_id, session_id, config_name)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [content, timestamp, workspace, workspace_id, session_id, config_name]
    );

    const dialogueId = dialogueResult.lastInsertRowid;

    // 2. 更新词语频率
    for (const word of words) {
      await run(
        `INSERT INTO word_frequency (word, frequency, last_seen) VALUES (?, 1, ?)
         ON CONFLICT(word) DO UPDATE SET frequency = frequency + 1, last_seen = ?`,
        [word, timestamp, timestamp]
      );
    }

    // 3. 插入关键词
    for (const kw of keywords) {
      await run(
        `INSERT INTO keywords (keyword, weight, dialogue_id, timestamp) VALUES (?, ?, ?, ?)`,
        [kw.word, kw.weight, dialogueId, timestamp]
      );
    }

    // 4. 更新指令统计
    for (const cmd of commands) {
      await run(
        `INSERT INTO commands (command, args, frequency, last_used) VALUES (?, ?, 1, ?)
         ON CONFLICT(command) DO UPDATE SET frequency = frequency + 1, last_used = ?`,
        [cmd.command, cmd.args, timestamp, timestamp]
      );
    }

    return {
      id: dialogueId,
      wordsProcessed: words.length,
      keywordsExtracted: keywords.length
    };
  }

  /**
   * 获取高频词语（词云数据）
   * @param {number} limit - 返回数量
   * @returns {Array<{word: string, frequency: number}>}
   */
  async getTopWords(limit = 100) {
    const rows = await query(
      `SELECT word, frequency FROM word_frequency
       ORDER BY frequency DESC
       LIMIT ?`,
      [limit]
    );

    return rows.map(row => ({
      text: row.word,
      value: row.frequency
    }));
  }

  /**
   * 获取时间趋势数据
   * @param {number} days - 天数
   * @returns {object} 趋势数据
   */
  async getTrend(days = 7) {
    // 简化方案：基于对话日期的统计
    const rows = await query(
      `SELECT date(timestamp) as date, COUNT(*) as count
       FROM dialogues
       WHERE timestamp > datetime('now', '-' || ? || ' days')
       GROUP BY date(timestamp)
       ORDER BY date ASC`,
      [days]
    );

    const dates = rows.map(r => r.date);
    const counts = rows.map(r => r.count);

    return {
      dates,
      series: [{
        name: '对话数',
        data: counts
      }]
    };
  }

  /**
   * 获取统计概览
   * @returns {object} 概览数据
   */
  async getSummary() {
    const dialogues = await query('SELECT COUNT(*) as count FROM dialogues');
    const words = await query('SELECT COUNT(*) as count FROM word_frequency');

    return {
      totalDialogues: dialogues[0]?.count || 0,
      uniqueWords: words[0]?.count || 0
    };
  }

  /**
   * 清空历史数据
   * @returns {object} 清空结果
   */
  async clearAll() {
    await run('DELETE FROM dialogues');
    await run('DELETE FROM word_frequency');
    await run('DELETE FROM keywords');
    await run('DELETE FROM commands');

    return { success: true };
  }

  /**
   * 清理过期数据
   * @param {number} days - 保留天数
   */
  async cleanOldData(days = 90) {
    const cutoffDate = Date.now() - days * 24 * 60 * 60 * 1000;

    await run(
      'DELETE FROM dialogues WHERE timestamp < ?',
      [cutoffDate]
    );

    // 清理孤立的关键词
    await run(
      `DELETE FROM keywords WHERE dialogue_id NOT IN (SELECT id FROM dialogues)`
    );
  }

  /**
   * 获取所有对话记录
   * @returns {Array} 对话数组
   */
  async getAllDialogues() {
    const rows = await query(
      'SELECT * FROM dialogues ORDER BY timestamp DESC LIMIT 1000'
    );
    return rows;
  }

  /**
   * 获取高频指令
   * @param {number} limit - 返回数量
   * @returns {Array} 指令数组
   */
  async getTopCommands(limit = 100) {
    const rows = await query(
      `SELECT command, args, frequency, last_used
       FROM commands
       ORDER BY frequency DESC
       LIMIT ?`,
      [limit]
    );
    return rows;
  }

  /**
   * 处理本地队列（降级策略）
   * @returns {number} 处理的条目数
   */
  async processQueue() {
    const queuePath = path.join(getDataDir(), 'dialogue-queue.json');

    if (!fs.existsSync(queuePath)) {
      return 0;
    }

    try {
      const queue = JSON.parse(fs.readFileSync(queuePath, 'utf8'));
      let processed = 0;

      for (const item of queue) {
        try {
          await this.insertDialogueFromQueue(item);
          processed++;
        } catch (e) {
          log('ERROR', 'Failed to process queue item', { error: e.message });
        }
      }

      if (processed > 0) {
        fs.writeFileSync(queuePath, '[]');
      }

      return processed;
    } catch (e) {
      log('ERROR', 'Failed to process queue', { error: e.message });
      return 0;
    }
  }

  /**
   * 从队列数据插入对话
   * @param {object} item - 队列项
   */
  async insertDialogueFromQueue(item) {
    const TextAnalyzer = require('../utils/textAnalyzer');
    const analyzer = new TextAnalyzer();

    const words = analyzer.tokenize(item.content);
    const keywords = analyzer.extractKeywords(item.content);
    const commands = analyzer.extractCommands(item.content);

    return await this.insertDialogue({
      ...item,
      words,
      keywords,
      commands
    });
  }
}

module.exports = DialogueDB;
```

- [ ] **Step 4: 运行测试**

```bash
cd web/server
npm test -- tests/dialogueDB.test.js
```

预期: PASS

- [ ] **Step 5: 提交**

```bash
git add web/server/src/services/dialogueDB.js web/server/tests/dialogueDB.test.js
git commit -m "feat(dialogueDB): add dialogue database service with CRUD operations"
```

---

## 阶段二：后端 API 层

### Task 4: 创建对话统计 API 路由

**文件：**
- 创建: `web/server/src/routes/dialogue-stats.js`
- 测试: `web/server/tests/dialogue-stats.test.js`

- [ ] **Step 1: 编写 API 测试**

```javascript
// web/server/tests/dialogue-stats.test.js
const request = require('supertest');
const app = require('../src/index');

describe('Dialogue Stats API', () => {
  describe('POST /api/dialogue-stats/track', () => {
    test('should record dialogue successfully', async () => {
      const res = await request(app)
        .post('/api/dialogue-stats/track')
        .send({
          content: '查看配置文件',
          timestamp: Date.now(),
          workspace: '/test',
          session_id: 'test-session'
        });

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('success', true);
    });

    test('should return 400 for missing content', async () => {
      const res = await request(app)
        .post('/api/dialogue-stats/track')
        .send({ timestamp: Date.now() });

      expect(res.status).toBe(400);
    });
  });

  describe('GET /api/dialogue-stats/words', () => {
    test('should return word frequency data', async () => {
      const res = await request(app)
        .get('/api/dialogue-stats/words');

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('words');
      expect(Array.isArray(res.body.words)).toBe(true);
    });
  });

  describe('GET /api/dialogue-stats/summary', () => {
    test('should return summary statistics', async () => {
      const res = await request(app)
        .get('/api/dialogue-stats/summary');

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('totalDialogues');
      expect(res.body).toHaveProperty('uniqueWords');
    });
  });

  describe('DELETE /api/dialogue-stats/clear', () => {
    test('should clear all dialogue data', async () => {
      const res = await request(app)
        .delete('/api/dialogue-stats/clear');

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('success', true);
    });
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

```bash
cd web/server
npm test -- tests/dialogue-stats.test.js
```

预期: FAIL - "Cannot GET /api/dialogue-stats/track"

- [ ] **Step 3: 创建 API 路由实现**

```javascript
// web/server/src/routes/dialogue-stats.js
const express = require('express');
const router = express.Router();
const DialogueDB = require('../services/dialogueDB');
const TextAnalyzer = require('../utils/textAnalyzer');
const { getLogFilePath } = require('../db/sqlite');

const dialogueDB = new DialogueDB();
const analyzer = new TextAnalyzer();

// 记录对话（Hook 调用）
router.post('/track', async (req, res) => {
  try {
    const { content, timestamp, workspace, workspace_id, session_id, config_name } = req.body;

    // 参数验证
    if (!content) {
      return res.status(400).json({ error: 'content is required' });
    }

    // 文本分析
    const words = analyzer.tokenize(content);
    const keywords = analyzer.extractKeywords(content);
    const commands = analyzer.extractCommands(content);

    // 存储到数据库
    const result = await dialogueDB.insertDialogue({
      content,
      timestamp: timestamp || Date.now(),
      workspace,
      workspace_id,
      session_id,
      config_name,
      words,
      keywords,
      commands
    });

    res.json({
      success: true,
      ...result
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 获取词云数据
router.get('/words', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 100;
    const words = await dialogueDB.getTopWords(limit);
    res.json({ words });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 获取趋势数据
router.get('/trend', async (req, res) => {
  try {
    const days = parseInt(req.query.days) || 7;
    const trend = await dialogueDB.getTrend(days);
    res.json(trend);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 获取统计概览
router.get('/summary', async (req, res) => {
  try {
    const summary = await dialogueDB.getSummary();
    res.json(summary);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 清空历史数据
router.delete('/clear', async (req, res) => {
  try {
    const result = await dialogueDB.clearAll();
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 导出统计数据
router.get('/export', async (req, res) => {
  try {
    const [dialogues, words, commands] = await Promise.all([
      dialogueDB.getAllDialogues(),
      dialogueDB.getTopWords(1000),
      dialogueDB.getTopCommands(100)
    ]);

    res.json({
      exportDate: new Date().toISOString(),
      dialogues,
      words,
      commands
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
```

- [ ] **Step 4: 在 index.js 中注册路由**

```javascript
// web/server/src/index.js
// 在 "app.use('/api', require('./routes/proxy'));" 后添加
app.use('/api', require('./routes/dialogue-stats'));
```

- [ ] **Step 5: 运行测试**

```bash
cd web/server
npm test -- tests/dialogue-stats.test.js
```

预期: PASS

- [ ] **Step 6: 提交**

```bash
git add web/server/src/routes/dialogue-stats.js web/server/tests/dialogue-stats.test.js web/server/src/index.js
git commit -m "feat(api): add dialogue stats API endpoints"
```

---

## 阶段三：前端页面

### Task 5: 创建前端 API 调用模块

**文件：**
- 创建: `web/client/src/api/dialogueStats.js`

- [ ] **Step 1: 创建 API 模块**

```javascript
// web/client/src/api/dialogueStats.js
const API_BASE = '/api/dialogue-stats';

export async function trackDialogue(data) {
  const res = await fetch(`${API_BASE}/track`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
  if (!res.ok) throw new Error('Failed to track dialogue');
  return res.json();
}

export async function getWords(limit = 100) {
  const res = await fetch(`${API_BASE}/words?limit=${limit}`);
  if (!res.ok) throw new Error('Failed to fetch words');
  return res.json();
}

export async function getTrend(days = 7) {
  const res = await fetch(`${API_BASE}/trend?days=${days}`);
  if (!res.ok) throw new Error('Failed to fetch trend');
  return res.json();
}

export async function getSummary() {
  const res = await fetch(`${API_BASE}/summary`);
  if (!res.ok) throw new Error('Failed to fetch summary');
  return res.json();
}

export async function clearDialogueStats() {
  const res = await fetch(`${API_BASE}/clear`, { method: 'DELETE' });
  if (!res.ok) throw new Error('Failed to clear stats');
  return res.json();
}
```

- [ ] **Step 2: 提交**

```bash
git add web/client/src/api/dialogueStats.js
git commit -m "feat(api): add dialogue stats API client"
```

---

### Task 6: 创建词云组件

**文件：**
- 创建: `web/client/src/components/WordCloud.vue`

- [ ] **Step 1: 创建组件**

```vue
<!-- web/client/src/components/WordCloud.vue -->
<template>
  <div class="bg-gnc-card p-4 rounded-lg">
    <h3 class="text-lg font-semibold mb-4">词云图</h3>
    <div ref="wordCloudRef" class="w-full h-64 flex items-center justify-center">
      <p v-if="!words.length" class="text-gray-400">暂无数据</p>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, watch } from 'vue';
import WordCloud from 'wordcloud2.js';

const props = defineProps({
  words: {
    type: Array,
    default: () => []
  }
});

const wordCloudRef = ref(null);

const renderWordCloud = () => {
  if (!wordCloudRef.value || !props.words.length) return;

  WordCloud(wordCloudRef.value, {
    list: props.words.map(w => [w.text, w.value]),
    gridSize: 8,
    weightFactor: 2,
    fontFamily: 'Microsoft YaHei, sans-serif',
    color: 'random-light',
    backgroundColor: 'transparent'
  });
};

onMounted(renderWordCloud);
watch(() => props.words, renderWordCloud, { deep: true });
</script>
```

- [ ] **Step 2: 提交**

```bash
git add web/client/src/components/WordCloud.vue
git commit -m "feat(components): add WordCloud component"
```

---

### Task 7: 创建趋势图组件

**文件：**
- 创建: `web/client/src/components/TrendChart.vue`

- [ ] **Step 1: 创建组件**

```vue
<!-- web/client/src/components/TrendChart.vue -->
<template>
  <div class="bg-gnc-card p-4 rounded-lg">
    <h3 class="text-lg font-semibold mb-4">使用趋势 (最近{{ days }}天)</h3>
    <div ref="chartRef" class="w-full h-72"></div>
  </div>
</template>

<script setup>
import { ref, onMounted, watch } from 'vue';
import * as echarts from 'echarts';

const props = defineProps({
  trendData: {
    type: Object,
    default: () => ({ dates: [], series: [] })
  },
  days: {
    type: Number,
    default: 7
  }
});

const chartRef = ref(null);
let chart = null;

const renderChart = () => {
  if (!chartRef.value) return;

  if (!chart) {
    chart = echarts.init(chartRef.value);
  }

  const option = {
    tooltip: { trigger: 'axis' },
    legend: {
      data: props.trendData.series.map(s => s.name),
      textStyle: { color: '#fff' }
    },
    xAxis: {
      type: 'category',
      data: props.trendData.dates,
      axisLabel: { color: '#fff' }
    },
    yAxis: {
      type: 'value',
      axisLabel: { color: '#fff' }
    },
    series: props.trendData.series.map(s => ({
      name: s.name,
      type: 'line',
      data: s.data,
      smooth: true
    })),
    backgroundColor: 'transparent'
  };

  chart.setOption(option);
};

onMounted(renderChart);
watch(() => props.trendData, renderChart, { deep: true });
</script>
```

- [ ] **Step 2: 提交**

```bash
git add web/client/src/components/TrendChart.vue
git commit -m "feat(components): add TrendChart component with ECharts"
```

---

### Task 8: 创建排行榜组件

**文件：**
- 创建: `web/client/src/components/FreqRanking.vue`

- [ ] **Step 1: 创建组件**

```vue
<!-- web/client/src/components/FreqRanking.vue -->
<template>
  <div class="bg-gnc-card p-4 rounded-lg">
    <h3 class="text-lg font-semibold mb-4">高频词语 TOP 20</h3>
    <div class="space-y-2 max-h-96 overflow-y-auto">
      <div
        v-for="(item, index) in ranking"
        :key="item.text"
        class="flex justify-between items-center p-2 rounded"
        :class="{ 'bg-gnc-accent/30': index < 3 }"
      >
        <div class="flex items-center gap-2">
          <span class="text-gnc-accent font-mono w-6">{{ index + 1 }}.</span>
          <span>{{ item.text }}</span>
        </div>
        <span class="text-gnc-accent font-semibold">{{ item.value }}次</span>
      </div>
      <p v-if="!ranking.length" class="text-gray-400 text-center py-4">暂无数据</p>
    </div>
  </div>
</template>

<script setup>
defineProps({
  ranking: {
    type: Array,
    default: () => []
  }
});
</script>
```

- [ ] **Step 2: 提交**

```bash
git add web/client/src/components/FreqRanking.vue
git commit -m "feat(components): add FreqRanking component"
```

---

### Task 9: 创建对话统计主页面

**文件：**
- 创建: `web/client/src/views/DialogueStats.vue`

- [ ] **Step 1: 创建主页面**

```vue
<!-- web/client/src/views/DialogueStats.vue -->
<template>
  <div class="space-y-6">
    <div class="flex justify-between items-center">
      <h1 class="text-2xl font-bold">对话统计</h1>
      <button
        @click="refreshData"
        class="px-4 py-2 bg-gnc-accent rounded hover:opacity-80"
      >
        刷新
      </button>
    </div>

    <!-- 统计概览 -->
    <div class="bg-gnc-card p-4 rounded-lg flex gap-8">
      <div>
        <div class="text-gray-400">总输入</div>
        <div class="text-2xl font-bold">{{ summary.totalDialogues }} 条</div>
      </div>
      <div>
        <div class="text-gray-400">去重词语</div>
        <div class="text-2xl font-bold">{{ summary.uniqueWords }} 个</div>
      </div>
    </div>

    <!-- 词云和排行榜 -->
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <WordCloud :words="words" />
      <FreqRanking :ranking="words" />
    </div>

    <!-- 趋势图 -->
    <TrendChart :trend-data="trend" :days="trendDays" />
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import WordCloud from '../components/WordCloud.vue';
import TrendChart from '../components/TrendChart.vue';
import FreqRanking from '../components/FreqRanking.vue';
import * as dialogueStatsApi from '../api/dialogueStats';

const summary = ref({ totalDialogues: 0, uniqueWords: 0 });
const words = ref([]);
const trend = ref({ dates: [], series: [] });
const trendDays = ref(7);

async function loadData() {
  try {
    const [summaryRes, wordsRes, trendRes] = await Promise.all([
      dialogueStatsApi.getSummary(),
      dialogueStatsApi.getWords(100),
      dialogueStatsApi.getTrend(trendDays.value)
    ]);

    summary.value = summaryRes;
    words.value = wordsRes.words;
    trend.value = trendRes;
  } catch (error) {
    console.error('Failed to load dialogue stats:', error);
  }
}

function refreshData() {
  loadData();
}

onMounted(loadData);
</script>
```

- [ ] **Step 2: 在路由中注册**

```javascript
// web/client/src/router.js
// 在文件顶部添加导入
import DialogueStats from './views/DialogueStats.vue';

// 在 routes 数组中添加
{ path: '/dialogue-stats', name: 'dialogue-stats', component: DialogueStats }
```

- [ ] **Step 3: 提交**

```bash
git add web/client/src/views/DialogueStats.vue web/client/src/router.js
git commit -m "feat(views): add DialogueStats view with route"
```

---

### Task 10: 更新应用导航

**文件：**
- 修改: `web/client/src/App.vue`

- [ ] **Step 1: 添加导航链接**

查看 `App.vue` 文件，找到导航部分，添加"对话统计"链接。具体位置和样式根据现有代码调整。

- [ ] **Step 2: 提交**

```bash
git add web/client/src/App.vue
git commit -m "feat(nav): add dialogue stats navigation link"
```

---

## 阶段四：Hook 脚本

### Task 11: 创建敏感信息过滤配置

**文件：**
- 创建: `~/.gnc/data/sensitive-patterns.json`

- [ ] **Step 1: 创建隐私保护配置**

```bash
mkdir -p ~/.gnc/data
cat > ~/.gnc/data/sensitive-patterns.json << 'EOF'
{
  "patterns": [
    {"name": "API Key", "regex": "sk-[a-zA-Z0-9]{32,}", "action": "redact"},
    {"name": "Password", "regex": "(password|passwd|pwd)\\s*[=:]\\s*\\S+", "action": "redact"}
  ]
}
EOF
```

- [ ] **Step 2: 创建隐私说明文档**

```bash
cat > ~/.gnc/docs/PRIVACY.md << 'EOF'
# 对话统计功能隐私说明

## 数据收集

本功能会记录您在 Claude Code 中的所有用户输入，用于统计和分析。

## 隐私保护

1. **本地存储**: 所有数据仅存储在本地 `~/.gnc/data/stats.db`，不上传到云端
2. **数据加密**: 建议使用 BitLocker 或文件系统加密保护 `stats.db`
3. **敏感信息**: 请勿在对话中输入以下敏感信息：
   - API 密钥
   - 密码
   - 信用卡号
   - 个人身份信息

## 数据管理

- **数据保留**: 默认保留最近 90 天的数据
- **手动清理**: 访问 http://localhost:3000/dialogue-stats 点击"清空"按钮
- **删除数据库**: 删除 `~/.gnc/data/stats.db` 可永久移除所有数据

## 禁用功能

编辑 `~/.claude/settings.json`，删除 `preUserPromptHook` 配置即可禁用。
EOF
```

- [ ] **Step 3: 提交**

```bash
git add ~/.gnc/data/sensitive-patterns.json ~/.gnc/docs/PRIVACY.md
git commit -m "feat(privacy): add sensitive data patterns and privacy notice"
```

---

### Task 12: 创建对话追踪 Hook

**文件：**
- 创建: `hooks/dialogue-tracker-hook.ps1`

- [ ] **Step 1: 创建 Hook 脚本**

```powershell
# hooks/dialogue-tracker-hook.ps1
# GNC Dialogue Tracker Hook
# 捕获用户输入并发送到后端 API 进行统计

param(
    [Parameter(Mandatory=$false)]
    [string]$Workspace = (Get-Location).Path
)

# =============================================================================
# Configuration
# =============================================================================
$hookTimestamp = Get-Date -Format 'yyyy-MM-dd HH:mm:ss.fff'
$logFile = "$env:USERPROFILE\.gnc\logs\dialogue-stats-errors.log"
$apiBaseUrl = "http://localhost:3000"
$queuePath = "$env:USERPROFILE\.gnc\data\dialogue-queue.json"
$queueMaxSize = 1000

# =============================================================================
# Helper Functions
# =============================================================================
function Write-DebugLog {
    param([string]$Message)
    $logEntry = "[$hookTimestamp] $Message"
    try { Add-Content -Path $logFile -Value $logEntry } catch { }
}

# =============================================================================
# Read stdin JSON
# =============================================================================
$Event = $null
$Message = $null
$hookData = @{}

try {
    $stdinInput = [Console]::In.ReadToEnd()
    if ($stdinInput -and $stdinInput.Trim()) {
        $hookData = $stdinInput | ConvertFrom-Json
        if ($hookData.hook_event_name) { $Event = $hookData.hook_event_name }
        if ($hookData.message) { $Message = $hookData.message }
        if ($hookData.cwd) { $Workspace = $hookData.cwd }
    }
} catch {
    Write-DebugLog "Failed to parse stdin: $($_.Exception.Message)"
}

# =============================================================================
# Main Execution
# =============================================================================
if ($Message) {
    $timestamp = Get-Date -Format 'yyyy-MM-dd HH:mm:ss.fff'
    $configName = $env:GNC_CONFIG_NAME

    $payload = @{
        content = $Message
        timestamp = $timestamp
        workspace = $Workspace
        session_id = $hookData.session_id
        config_name = $configName
    } | ConvertTo-Json -Compress

    try {
        $apiUrl = "$apiBaseUrl/api/dialogue-stats/track"
        Invoke-RestMethod -Uri $apiUrl -Method POST -Body $payload `
            -ContentType 'application/json' -TimeoutSec 3 `
            -ErrorAction Stop | Out-Null
        Write-DebugLog "[OK] Dialogue tracked successfully"
    } catch {
        # API 失败，写入本地队列
        try {
            $queueDir = Split-Path -Parent $queuePath
            if (-not (Test-Path $queueDir)) {
                New-Item -ItemType Directory -Path $queueDir -Force | Out-Null
            }

            $queue = if (Test-Path $queuePath) {
                Get-Content $queuePath | ConvertFrom-Json
            } else { @() }

            if ($queue.Count -lt $queueMaxSize) {
                $queue += ($payload | ConvertFrom-Json)
                $queue | ConvertTo-Json -Depth 10 | Set-Content $queuePath
                Write-DebugLog "[INFO] Queued dialogue (API unavailable)"
            }
        } catch {
            Write-DebugLog "[FAIL] Failed to queue dialogue: $($_.Exception.Message)"
        }
    }
}
```

- [ ] **Step 2: 确保 hooks 目录存在**

```bash
mkdir -p ~/.gnc/hooks
```

- [ ] **Step 3: 提交**

```bash
git add hooks/dialogue-tracker-hook.ps1
git commit -m "feat(hooks): add dialogue tracker hook with queue fallback"
```

---

## 阶段五：部署与配置

### Task 13: 安装前端依赖

- [ ] **Step 1: 安装 ECharts 和 wordcloud2.js**

```bash
cd web/client
npm install echarts wordcloud2.js
```

- [ ] **Step 2: 安装后端依赖**

```bash
cd ../server
npm install nodejieba
```

如果遇到编译错误，请先安装编译工具：
```bash
npm install --global windows-build-tools
```

- [ ] **Step 3: 提交**

```bash
git add web/client/package.json web/client/package-lock.json web/server/package.json web/server/package-lock.json
git commit -m "chore(deps): install echarts, wordcloud2.js and nodejieba"
```

---

### Task 14: 配置 Claude Code Hook

- [ ] **Step 1: 备份现有配置**

```bash
cp ~/.claude/settings.json ~/.claude/settings.json.backup
```

- [ ] **Step 2: 编辑 settings.json 添加 Hook**

在 `~/.claude/settings.json` 的 `hooks` 部分添加：

```json
{
  "hooks": {
    "preUserPromptHook": "powershell -NoProfile -ExecutionPolicy Bypass -File C:\\Users\\Administrator\\.gnc\\hooks\\dialogue-tracker-hook.ps1"
  }
}
```

- [ ] **Step 3: 验证配置**

```bash
cat ~/.claude/settings.json
```

- [ ] **Step 4: 创建 Hook 配置文档**

```bash
cat > ~/.gnc/docs/HOOK_SETUP.md << 'EOF'
# 对话统计 Hook 配置

## 启用 Hook

编辑 `~/.claude/settings.json`，添加以下内容：

```json
{
  "hooks": {
    "preUserPromptHook": "powershell -NoProfile -ExecutionPolicy Bypass -File C:\\Users\\Administrator\\.gnc\\hooks\\dialogue-tracker-hook.ps1"
  }
}
```

## 禁用 Hook

从 `settings.json` 中删除 `preUserPromptHook` 配置即可。
EOF
```

- [ ] **Step 5: 提交**

```bash
git add docs/HOOK_SETUP.md
git commit -m "docs: add hook setup instructions"
```

---

### Task 15: 启动定时任务处理队列

**文件：**
- 修改: `web/server/src/index.js`
- 修改: `web/server/package.json`

- [ ] **Step 0: 安装 node-schedule 依赖**

```bash
cd web/server
npm install node-schedule
```

- [ ] **Step 1: 在 index.js 中添加队列处理定时任务**

```javascript
// web/server/src/index.js
// 在文件末尾、module.exports 之前添加

// 对话统计队列处理定时任务
const DialogueDB = require('./services/dialogueDB');
const dialogueDB = new DialogueDB();

if (process.env.NODE_ENV !== 'test') {
  setInterval(async () => {
    try {
      const processed = await dialogueDB.processQueue();
      if (processed > 0) {
        console.log(`[DialogueStats] Processed ${processed} queued items`);
      }
    } catch (e) {
      console.error('[DialogueStats] Queue processing failed:', e.message);
    }
  }, 5 * 60 * 1000); // 每 5 分钟

  // 数据清理定时任务（每天凌晨 3 点）
  schedule.scheduleJob('0 3 * * *', async () => {
    try {
      await dialogueDB.cleanOldData(90);
      console.log('[DialogueStats] Cleaned old data (90 days)');
    } catch (e) {
      console.error('[DialogueStats] Data cleanup failed:', e.message);
    }
  });
}
```

需要先安装 `node-schedule`：
```bash
cd web/server
npm install node-schedule
```

- [ ] **Step 2: 添加 schedule 导入**

```javascript
// 在文件顶部添加
const schedule = require('node-schedule');
```

- [ ] **Step 3: 提交**

```bash
git add web/server/src/index.js web/server/package.json
git commit -m "feat(scheduler): add dialogue stats queue processing and data cleanup"
```

---

### Task 16: 构建和测试

- [ ] **Step 1: 构建前端**

```bash
cd web/client
npm run build
```

- [ ] **Step 2: 启动服务器**

```bash
cd ../server
npm start
```

- [ ] **Step 3: 访问测试页面**

打开浏览器访问 `http://localhost:3000/dialogue-stats`

- [ ] **Step 4: 测试 Hook**

发送一条消息给 Claude Code，检查：
1. Hook 是否被调用
2. 日志文件 `~/.gnc/logs/dialogue-stats-errors.log`
3. 数据库中是否有记录

- [ ] **Step 5: 手动测试验证清单**

- [ ] 词云图显示正常
- [ ] 排行榜显示正常
- [ ] 趋势图显示正常
- [ ] 概览统计正确
- [ ] Hook 捕获对话
- [ ] API 响应正确

---

## 验证与完成

### Task 17: 端到端测试

- [ ] **Step 1: 运行所有测试**

```bash
cd web/server
npm test
```

- [ ] **Step 2: 检查测试覆盖率**

所有测试应该通过。

- [ ] **Step 3: 功能验证**

1. 在 Claude Code 中发送几条测试消息
2. 打开 `http://localhost:3000/dialogue-stats`
3. 验证数据是否正确显示
4. 检查数据库 `~/.gnc/data/stats.db`

- [ ] **Step 4: 提交最终版本**

```bash
git add -A
git commit -m "feat(dialogue-stats): complete dialogue statistics feature"
```

- [ ] **Step 5: 创建版本标签**

```bash
git tag -a v0.1.0-dialogue-stats -m "Add dialogue statistics feature"
git push origin v0.1.0-dialogue-stats
```

---

## 故障排除

### 问题 1: nodejieba 安装失败

**症状：** `npm install nodejieba` 报错

**解决方案：**
```bash
# 方法 1：安装编译工具
npm install --global windows-build-tools
npm install nodejieba

# 方法 2：使用预编译版本
npm install nodejieba@2.6.0 --build-from-source=false
```

### 问题 2: Hook 未被调用

**症状：** 发送消息后没有日志记录

**检查清单：**
1. `~/.claude/settings.json` 是否正确配置
2. Hook 文件路径是否正确
3. PowerShell 执行策略是否允许脚本运行

**解决方案：**
```powershell
# 检查执行策略
Get-ExecutionPolicy

# 如果是 Restricted，设置为 RemoteSigned
Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser
```

### 问题 3: API 返回 404

**症状：** 访问 `/api/dialogue-stats/*` 返回 404

**检查清单：**
1. 路由是否正确注册在 `index.js` 中
2. 服务器是否已重启
3. 路由路径是否正确（`/api/dialogue-stats` 而非 `/api/stats`）

---

## 后续优化建议

1. **性能优化**
   - 添加数据库查询缓存
   - 批量插入队列数据
   - 使用 Web Worker 处理文本分析

2. **功能扩展**
   - 支持导出为 CSV/Excel
   - 添加词语关联分析
   - 支持时间范围筛选

3. **用户体验**
   - 添加加载动画
   - 优化移动端显示
   - 添加实时更新（WebSocket）
