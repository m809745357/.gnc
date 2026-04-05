# Prompt 模板管理器 实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 实现 Prompt 模板管理器 MVP，支持模板的 CRUD、变量插值、分类标签和搜索。

**Architecture:** 后端 Express 路由 + 服务层 + MySQL 存储；前端 Vue 3 SPA 页面 + 业务组件；CLI 命令扩展。遵循现有代码模式。

**Tech Stack:** Express.js, MySQL, Vue 3 (Composition API), Tailwind CSS, Commander.js, @clack/prompts

**Spec:** `docs/superpowers/specs/2026-04-05-prompt-template-manager-design.md`

---

## File Structure

```
web/server/src/
├── db/schema/
│   └── 005_prompt_templates.sql      # 新建: 表结构
├── routes/
│   └── prompt.js                      # 新建: API 路由
└── services/
    └── prompt.js                      # 新建: 业务逻辑

web/server/src/index.js                # 修改: 注册路由

web/client/src/
├── api/
│   └── prompt.js                      # 新建: API 封装
├── views/
│   └── PromptTemplates.vue            # 新建: 主页面
├── components/business/
│   ├── PromptCard.vue                 # 新建: 模板卡片
│   ├── PromptForm.vue                 # 新建: 创建/编辑表单
│   └── VariableFillForm.vue           # 新建: 变量填充表单
└── router.js                          # 修改: 添加路由

cli/src/commands/
└── prompt.mjs                         # 新建: CLI 命令

cli/src/index.mjs                      # 修改: 注册命令
```

---

### Task 1: 数据库表结构

**Files:**
- Create: `web/server/src/db/schema/005_prompt_templates.sql`

- [ ] **Step 1: 创建 SQL schema 文件**

```sql
-- Prompt 模板管理表
CREATE TABLE IF NOT EXISTS prompt_templates (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL COMMENT '模板名称',
    description VARCHAR(500) DEFAULT NULL COMMENT '模板描述',
    category VARCHAR(50) NOT NULL DEFAULT 'custom' COMMENT '分类: coding/review/docs/testing/custom',
    content TEXT NOT NULL COMMENT '模板内容，支持 {{variable}} 插值',
    variables JSON DEFAULT NULL COMMENT '变量定义',
    tags JSON DEFAULT NULL COMMENT '标签列表',
    usage_count INT DEFAULT 0 COMMENT '使用次数',
    is_favorite TINYINT(1) DEFAULT 0 COMMENT '是否收藏',
    workspace_id VARCHAR(100) DEFAULT NULL COMMENT '绑定工作区',
    sort_order INT DEFAULT 0 COMMENT '排序权重',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_category (category),
    INDEX idx_workspace (workspace_id),
    INDEX idx_favorite (is_favorite),
    INDEX idx_usage (usage_count DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

- [ ] **Step 2: 在 initDB 中注册 schema**

检查 `web/server/src/db/mysql.js` 中 schema 加载机制。如果是自动扫描 `schema/` 目录则无需修改；如果是手动列表，则添加 `005_prompt_templates.sql`。

- [ ] **Step 3: 验证表创建**

运行: `cd D:/GenericNodeConsole/web/server && node -e "require('./src/db/mysql').initDB().then(() => process.exit(0))"`
Expected: 无错误输出

---

### Task 2: 后端服务层

**Files:**
- Create: `web/server/src/services/prompt.js`

- [ ] **Step 1: 创建 PromptService**

```javascript
const db = require('../db/mysql');

function log(level, message, data = {}) {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] [${level}] ${message}`, data);
}

/**
 * 渲染模板内容，替换变量
 */
function renderTemplate(content, variables = {}) {
  return content.replace(/\{\{(\w+)\}\}/g, (match, varName) => {
    return variables[varName] !== undefined ? variables[varName] : match;
  });
}

/**
 * 从内容中提取变量名
 */
function extractVariables(content) {
  const regex = /\{\{(\w+)\}\}/g;
  const vars = new Set();
  let match;
  while ((match = regex.exec(content)) !== null) {
    vars.add(match[1]);
  }
  return [...vars];
}

/**
 * 获取模板列表
 */
async function listTemplates(options = {}) {
  const { category, workspace_id, favorite, search, page = 1, pageSize = 20 } = options;

  let where = [];
  let params = [];

  if (category) {
    where.push('category = ?');
    params.push(category);
  }
  if (workspace_id) {
    where.push('(workspace_id = ? OR workspace_id IS NULL)');
    params.push(workspace_id);
  }
  if (favorite) {
    where.push('is_favorite = 1');
  }
  if (search) {
    where.push('(name LIKE ? OR description LIKE ? OR content LIKE ?)');
    const term = `%${search}%`;
    params.push(term, term, term);
  }

  const whereClause = where.length > 0 ? 'WHERE ' + where.join(' AND ') : '';

  const total = await db.query(
    `SELECT COUNT(*) as count FROM prompt_templates ${whereClause}`,
    params
  );

  const items = await db.query(
    `SELECT * FROM prompt_templates ${whereClause} ORDER BY is_favorite DESC, sort_order ASC, updated_at DESC LIMIT ? OFFSET ?`,
    [...params, parseInt(pageSize), (parseInt(page) - 1) * parseInt(pageSize)]
  );

  return {
    items: items.map(normalizeTemplate),
    total: Number(total[0].count),
    page: parseInt(page),
    pageSize: parseInt(pageSize)
  };
}

/**
 * 获取单个模板
 */
async function getTemplate(id) {
  const rows = await db.query('SELECT * FROM prompt_templates WHERE id = ?', [id]);
  if (rows.length === 0) return null;
  return normalizeTemplate(rows[0]);
}

/**
 * 创建模板
 */
async function createTemplate(data) {
  const { name, description, category, content, variables, tags, workspace_id } = data;

  if (!name || !content) {
    return { success: false, error: 'name and content are required' };
  }

  // 自动提取变量（如果未手动指定）
  const extractedVars = extractVariables(content);
  let finalVars = variables || [];
  if (extractedVars.length > 0 && finalVars.length === 0) {
    finalVars = extractedVars.map(v => ({
      name: v,
      type: 'text',
      required: true,
      label: v
    }));
  }

  const result = await db.execute(
    `INSERT INTO prompt_templates (name, description, category, content, variables, tags, workspace_id)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      name,
      description || null,
      category || 'custom',
      content,
      finalVars.length > 0 ? JSON.stringify(finalVars) : null,
      tags ? JSON.stringify(tags) : null,
      workspace_id || null
    ]
  );

  log('INFO', 'Template created', { id: result.insertId, name });
  return { success: true, id: result.insertId };
}

/**
 * 更新模板
 */
async function updateTemplate(id, data) {
  const fields = [];
  const params = [];

  const allowedFields = ['name', 'description', 'category', 'content', 'variables', 'tags', 'workspace_id', 'sort_order'];
  for (const field of allowedFields) {
    if (data[field] !== undefined) {
      fields.push(`${field} = ?`);
      if (['variables', 'tags'].includes(field)) {
        params.push(data[field] ? JSON.stringify(data[field]) : null);
      } else {
        params.push(data[field]);
      }
    }
  }

  if (fields.length === 0) {
    return { success: false, error: 'No fields to update' };
  }

  params.push(id);
  await db.execute(
    `UPDATE prompt_templates SET ${fields.join(', ')} WHERE id = ?`,
    params
  );

  log('INFO', 'Template updated', { id });
  return { success: true };
}

/**
 * 删除模板
 */
async function deleteTemplate(id) {
  const result = await db.execute('DELETE FROM prompt_templates WHERE id = ?', [id]);
  if (result.affectedRows === 0) {
    return { success: false, error: 'Template not found' };
  }
  log('INFO', 'Template deleted', { id });
  return { success: true };
}

/**
 * 使用模板（渲染 + 计数）
 */
async function useTemplate(id, variables = {}) {
  const template = await getTemplate(id);
  if (!template) {
    return { success: false, error: 'Template not found' };
  }

  const rendered = renderTemplate(template.content, variables);

  await db.execute(
    'UPDATE prompt_templates SET usage_count = usage_count + 1 WHERE id = ?',
    [id]
  );

  return {
    success: true,
    rendered,
    template_name: template.name
  };
}

/**
 * 切换收藏状态
 */
async function toggleFavorite(id) {
  const template = await getTemplate(id);
  if (!template) {
    return { success: false, error: 'Template not found' };
  }

  const newValue = template.is_favorite ? 0 : 1;
  await db.execute('UPDATE prompt_templates SET is_favorite = ? WHERE id = ?', [newValue, id]);

  return { success: true, is_favorite: !!newValue };
}

/**
 * 获取分类统计
 */
async function getCategories() {
  const rows = await db.query(
    'SELECT category, COUNT(*) as count FROM prompt_templates GROUP BY category ORDER BY count DESC'
  );
  return rows.map(r => ({
    category: r.category,
    count: Number(r.count)
  }));
}

/**
 * 标准化模板对象（解析 JSON 字段）
 */
function normalizeTemplate(row) {
  return {
    ...row,
    variables: typeof row.variables === 'string' ? JSON.parse(row.variables) : (row.variables || []),
    tags: typeof row.tags === 'string' ? JSON.parse(row.tags) : (row.tags || []),
    is_favorite: !!row.is_favorite,
    usage_count: Number(row.usage_count || 0)
  };
}

module.exports = {
  listTemplates,
  getTemplate,
  createTemplate,
  updateTemplate,
  deleteTemplate,
  useTemplate,
  toggleFavorite,
  getCategories,
  renderTemplate,
  extractVariables
};
```

- [ ] **Step 2: 验证服务加载**

运行: `cd D:/GenericNodeConsole/web/server && node -e "const s = require('./src/services/prompt'); console.log(Object.keys(s))"`
Expected: 输出所有导出函数名

---

### Task 3: 后端路由

**Files:**
- Create: `web/server/src/routes/prompt.js`
- Modify: `web/server/src/index.js`

- [ ] **Step 1: 创建路由文件**

```javascript
const express = require('express');
const PromptService = require('../services/prompt');

const router = express.Router();

// GET /api/prompts - 获取模板列表
router.get('/prompts', async (req, res) => {
  try {
    const result = await PromptService.listTemplates(req.query);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/prompts/categories - 获取分类统计
router.get('/prompts/categories', async (req, res) => {
  try {
    const categories = await PromptService.getCategories();
    res.json(categories);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/prompts/:id - 获取单个模板
router.get('/prompts/:id', async (req, res) => {
  try {
    const template = await PromptService.getTemplate(req.params.id);
    if (!template) {
      return res.status(404).json({ error: 'Template not found' });
    }
    res.json(template);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST /api/prompts - 创建模板
router.post('/prompts', async (req, res) => {
  try {
    const result = await PromptService.createTemplate(req.body);
    if (result.success) {
      res.status(201).json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// PUT /api/prompts/:id - 更新模板
router.put('/prompts/:id', async (req, res) => {
  try {
    const result = await PromptService.updateTemplate(req.params.id, req.body);
    if (result.success) {
      res.json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// DELETE /api/prompts/:id - 删除模板
router.delete('/prompts/:id', async (req, res) => {
  try {
    const result = await PromptService.deleteTemplate(req.params.id);
    if (result.success) {
      res.json(result);
    } else {
      res.status(404).json(result);
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST /api/prompts/:id/use - 使用模板
router.post('/prompts/:id/use', async (req, res) => {
  try {
    const result = await PromptService.useTemplate(req.params.id, req.body.variables);
    if (result.success) {
      res.json(result);
    } else {
      res.status(404).json(result);
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// PATCH /api/prompts/:id/favorite - 切换收藏
router.patch('/prompts/:id/favorite', async (req, res) => {
  try {
    const result = await PromptService.toggleFavorite(req.params.id);
    if (result.success) {
      res.json(result);
    } else {
      res.status(404).json(result);
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
```

- [ ] **Step 2: 注册路由到 index.js**

在 `web/server/src/index.js` 的路由注册区域（其他 `app.use('/api', ...)` 行附近）添加:

```javascript
app.use('/api', require('./routes/prompt'));
```

- [ ] **Step 3: 验证路由加载**

运行: `cd D:/GenericNodeConsole/web/server && node -e "const app = require('./src/index'); console.log('Routes loaded OK')"`
Expected: `Routes loaded OK`

---

### Task 4: 前端 API 封装

**Files:**
- Create: `web/client/src/api/prompt.js`

- [ ] **Step 1: 创建 API 文件**

先确认 `web/client/src/api/base.js` 中 `API_BASE` 的定义，然后创建:

```javascript
import { API_BASE } from './base.js';

const PROMPTS_API = `${API_BASE}/prompts`;

export async function listTemplates(params = {}) {
  const query = new URLSearchParams(params).toString();
  const url = query ? `${PROMPTS_API}?${query}` : PROMPTS_API;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`获取模板列表失败: ${res.status}`);
  return res.json();
}

export async function getTemplate(id) {
  const res = await fetch(`${PROMPTS_API}/${id}`);
  if (!res.ok) throw new Error(`获取模板失败: ${res.status}`);
  return res.json();
}

export async function createTemplate(data) {
  const res = await fetch(PROMPTS_API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
  if (!res.ok) throw new Error(`创建模板失败: ${res.status}`);
  return res.json();
}

export async function updateTemplate(id, data) {
  const res = await fetch(`${PROMPTS_API}/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
  if (!res.ok) throw new Error(`更新模板失败: ${res.status}`);
  return res.json();
}

export async function deleteTemplate(id) {
  const res = await fetch(`${PROMPTS_API}/${id}`, {
    method: 'DELETE'
  });
  if (!res.ok) throw new Error(`删除模板失败: ${res.status}`);
  return res.json();
}

export async function useTemplate(id, variables = {}) {
  const res = await fetch(`${PROMPTS_API}/${id}/use`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ variables })
  });
  if (!res.ok) throw new Error(`使用模板失败: ${res.status}`);
  return res.json();
}

export async function toggleFavorite(id) {
  const res = await fetch(`${PROMPTS_API}/${id}/favorite`, {
    method: 'PATCH'
  });
  if (!res.ok) throw new Error(`操作失败: ${res.status}`);
  return res.json();
}

export async function getCategories() {
  const res = await fetch(`${PROMPTS_API}/categories`);
  if (!res.ok) throw new Error(`获取分类失败: ${res.status}`);
  return res.json();
}
```

---

### Task 5: PromptCard 业务组件

**Files:**
- Create: `web/client/src/components/business/PromptCard.vue`

- [ ] **Step 1: 创建模板卡片组件**

```vue
<template>
  <Card clickable @click="$emit('click', template)">
    <div class="prompt-card-content">
      <!-- 头部: 名称 + 收藏 + 操作 -->
      <div class="flex items-start justify-between gap-3 mb-2">
        <div class="flex-1 min-w-0">
          <div class="flex items-center gap-2">
            <h3 class="text-sm font-mono font-bold text-white truncate">
              {{ template.name }}
            </h3>
            <button
              @click.stop="$emit('toggle-favorite', template)"
              class="fav-btn"
              :title="template.is_favorite ? '取消收藏' : '收藏'"
            >
              {{ template.is_favorite ? '★' : '☆' }}
            </button>
          </div>
          <p v-if="template.description" class="text-xs text-gray-400 mt-1 line-clamp-2">
            {{ template.description }}
          </p>
        </div>
      </div>

      <!-- 元信息 -->
      <div class="flex items-center gap-3 text-xs text-gray-500 mt-3">
        <span class="px-1.5 py-0.5 rounded bg-cyan-500/10 text-cyan-400 font-mono text-[10px] uppercase">
          {{ template.category }}
        </span>
        <span v-if="variableCount > 0" class="flex items-center gap-1">
          <span class="text-gray-400">&#123;&#123;</span>
          {{ variableCount }}个变量
        </span>
        <span>使用 {{ template.usage_count }} 次</span>
      </div>

      <!-- 标签 -->
      <div v-if="template.tags && template.tags.length > 0" class="flex flex-wrap gap-1 mt-2">
        <span
          v-for="tag in template.tags"
          :key="tag"
          class="px-1.5 py-0.5 rounded text-[10px] font-mono bg-white/5 text-gray-400"
        >
          #{{ tag }}
        </span>
      </div>

      <!-- 操作按钮 -->
      <div class="flex items-center gap-2 mt-4 pt-3 border-t border-white/5">
        <Button size="sm" variant="primary" @click.stop="$emit('use', template)">
          使用
        </Button>
        <Button size="sm" variant="ghost" @click.stop="$emit('edit', template)">
          编辑
        </Button>
        <Button size="sm" variant="danger" @click.stop="$emit('delete', template)">
          删除
        </Button>
      </div>
    </div>
  </Card>
</template>

<script setup>
import { computed } from 'vue';
import Card from '../base/Card.vue';
import Button from '../base/Button.vue';

const props = defineProps({
  template: {
    type: Object,
    required: true
  }
});

defineEmits(['click', 'use', 'edit', 'delete', 'toggle-favorite']);

const variableCount = computed(() => {
  return (props.template.variables || []).length;
});
</script>

<style scoped>
.fav-btn {
  color: #fbbf24;
  font-size: 14px;
  background: none;
  border: none;
  cursor: pointer;
  padding: 0;
  line-height: 1;
  opacity: 0.7;
  transition: opacity 0.2s;
}
.fav-btn:hover {
  opacity: 1;
}
.line-clamp-2 {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
</style>
```

---

### Task 6: PromptForm 业务组件

**Files:**
- Create: `web/client/src/components/business/PromptForm.vue`

- [ ] **Step 1: 创建模板表单组件**

这个组件用于创建和编辑模板，包含内容编辑和变量自动识别功能。

```vue
<template>
  <form @submit.prevent="handleSubmit" class="space-y-5">
    <Input
      v-model="form.name"
      label="TEMPLATE NAME"
      placeholder="E.G. CODE_REVIEW"
      required
    />

    <Textarea
      v-model="form.description"
      label="DESCRIPTION"
      placeholder="描述模板用途..."
      :rows="2"
    />

    <Select
      v-model="form.category"
      label="CATEGORY"
      :options="categoryOptions"
      required
    />

    <!-- 模板内容编辑 -->
    <div>
      <label class="block text-xs font-mono text-gray-400 mb-1.5 tracking-wider">CONTENT</label>
      <textarea
        v-model="form.content"
        class="w-full bg-[#0d1525] border border-white/10 rounded-lg p-3 text-sm font-mono text-white
               focus:border-cyan-500/50 focus:outline-none focus:ring-1 focus:ring-cyan-500/20
               min-h-[160px] resize-y"
        placeholder="使用 {{variable}} 插入变量&#10;E.G. 请审查 {{file_path}} 文件的 {{focus_area}}"
        required
        @input="detectVariables"
      ></textarea>
    </div>

    <!-- 已识别的变量 -->
    <div v-if="form.variables && form.variables.length > 0" class="space-y-3">
      <label class="block text-xs font-mono text-gray-400 tracking-wider">
        DETECTED VARIABLES ({{ form.variables.length }})
      </label>
      <div
        v-for="(v, index) in form.variables"
        :key="v.name"
        class="flex items-center gap-3 p-2.5 rounded-lg bg-white/[0.03] border border-white/5"
      >
        <code class="text-cyan-400 text-xs font-mono min-w-[100px]">{{ '{{' + v.name + '}}' }}</code>
        <select
          v-model="v.type"
          class="bg-[#0d1525] border border-white/10 rounded px-2 py-1 text-xs text-white"
        >
          <option value="text">文本</option>
          <option value="select">选择</option>
          <option value="textarea">多行文本</option>
        </select>
        <input
          v-model="v.label"
          placeholder="标签名"
          class="flex-1 bg-[#0d1525] border border-white/10 rounded px-2 py-1 text-xs text-white"
        />
        <label class="flex items-center gap-1 text-xs text-gray-400">
          <input type="checkbox" v-model="v.required" class="accent-cyan-500" />
          必填
        </label>
      </div>
    </div>

    <!-- 标签 -->
    <div>
      <label class="block text-xs font-mono text-gray-400 mb-1.5 tracking-wider">TAGS</label>
      <Input
        v-model="tagsInput"
        placeholder="逗号分隔, E.G. review,security,quality"
      />
    </div>

    <!-- 错误信息 -->
    <div v-if="errorMessage" class="flex items-center gap-2 text-red-400 text-xs">
      <span>✕</span>
      <span>{{ errorMessage }}</span>
    </div>

    <!-- 操作按钮 -->
    <div class="flex justify-end gap-3 pt-2">
      <Button type="button" variant="ghost" @click="$emit('cancel')">CANCEL</Button>
      <Button type="submit" variant="primary">{{ isEdit ? 'UPDATE' : 'CREATE' }}</Button>
    </div>
  </form>
</template>

<script setup>
import { reactive, watch, ref, onMounted } from 'vue';
import Input from '../base/Input.vue';
import Textarea from '../base/Textarea.vue';
import Select from '../base/Select.vue';
import Button from '../base/Button.vue';

const props = defineProps({
  modelValue: {
    type: Object,
    default: () => ({
      name: '',
      description: '',
      category: 'custom',
      content: '',
      variables: [],
      tags: []
    })
  },
  isEdit: {
    type: Boolean,
    default: false
  },
  errorMessage: {
    type: String,
    default: ''
  }
});

const emit = defineEmits(['submit', 'cancel', 'update:modelValue']);

const form = reactive({ ...props.modelValue });
const tagsInput = ref((form.tags || []).join(', '));

const categoryOptions = [
  { value: 'coding', label: 'Coding' },
  { value: 'review', label: 'Review' },
  { value: 'docs', label: 'Docs' },
  { value: 'testing', label: 'Testing' },
  { value: 'custom', label: 'Custom' }
];

watch(() => props.modelValue, (val) => {
  Object.assign(form, val);
  tagsInput.value = (val.tags || []).join(', ');
}, { deep: true });

function detectVariables() {
  const regex = /\{\{(\w+)\}\}/g;
  const found = new Set();
  let match;
  while ((match = regex.exec(form.content)) !== null) {
    found.add(match[1]);
  }

  const existing = new Map((form.variables || []).map(v => [v.name, v]));
  form.variables = [...found].map(name =>
    existing.get(name) || { name, type: 'text', required: true, label: name }
  );
}

function handleSubmit() {
  const tags = tagsInput.value
    .split(',')
    .map(t => t.trim())
    .filter(Boolean);

  emit('update:modelValue', { ...form, tags });
  emit('submit');
}

onMounted(() => {
  if (form.content) detectVariables();
});
</script>
```

---

### Task 7: VariableFillForm 业务组件

**Files:**
- Create: `web/client/src/components/business/VariableFillForm.vue`

- [ ] **Step 1: 创建变量填充表单**

用于"使用模板"时让用户填写变量值，并实时预览渲染结果。

```vue
<template>
  <div class="space-y-4">
    <h3 class="text-sm font-mono font-bold text-white">填写变量</h3>

    <div v-for="v in variables" :key="v.name" class="space-y-1">
      <label class="block text-xs font-mono text-gray-400">
        {{ v.label || v.name }}
        <span v-if="v.required" class="text-red-400">*</span>
      </label>

      <!-- text -->
      <input
        v-if="v.type === 'text'"
        v-model="values[v.name]"
        class="w-full bg-[#0d1525] border border-white/10 rounded-lg px-3 py-2 text-sm font-mono text-white
               focus:border-cyan-500/50 focus:outline-none"
        :placeholder="v.default || v.name"
      />

      <!-- select -->
      <select
        v-else-if="v.type === 'select'"
        v-model="values[v.name]"
        class="w-full bg-[#0d1525] border border-white/10 rounded-lg px-3 py-2 text-sm text-white"
      >
        <option v-for="opt in (v.options || [])" :key="opt" :value="opt">{{ opt }}</option>
      </select>

      <!-- textarea -->
      <textarea
        v-else-if="v.type === 'textarea'"
        v-model="values[v.name]"
        class="w-full bg-[#0d1525] border border-white/10 rounded-lg px-3 py-2 text-sm font-mono text-white
               focus:border-cyan-500/50 focus:outline-none min-h-[80px] resize-y"
        :placeholder="v.default || v.name"
      ></textarea>
    </div>

    <!-- 渲染预览 -->
    <div v-if="renderedContent" class="mt-4 p-3 rounded-lg bg-white/[0.03] border border-white/5">
      <label class="block text-xs font-mono text-gray-400 mb-2 tracking-wider">PREVIEW</label>
      <pre class="text-xs text-white/80 whitespace-pre-wrap font-mono">{{ renderedContent }}</pre>
    </div>

    <!-- 操作 -->
    <div class="flex justify-end gap-3 pt-2">
      <Button variant="ghost" @click="$emit('cancel')">CANCEL</Button>
      <Button variant="primary" @click="handleCopy">
        {{ copied ? 'COPIED!' : 'COPY TO CLIPBOARD' }}
      </Button>
    </div>
  </div>
</template>

<script setup>
import { reactive, computed, ref, onMounted } from 'vue';
import Button from '../base/Button.vue';
import { useTemplate } from '../../api/prompt.js';

const props = defineProps({
  template: {
    type: Object,
    required: true
  }
});

const emit = defineEmits(['cancel', 'used']);

const values = reactive({});
const copied = ref(false);

const variables = computed(() => props.template.variables || []);

const renderedContent = computed(() => {
  let content = props.template.content || '';
  return content.replace(/\{\{(\w+)\}\}/g, (match, varName) => {
    return values[varName] !== undefined && values[varName] !== ''
      ? values[varName]
      : match;
  });
});

onMounted(() => {
  // 填入默认值
  for (const v of variables.value) {
    values[v.name] = v.default || '';
  }
});

async function handleCopy() {
  try {
    // 调用后端 API 更新使用次数 + 获取渲染结果
    await useTemplate(props.template.id, { ...values });
    await navigator.clipboard.writeText(renderedContent.value);
    copied.value = true;
    setTimeout(() => { copied.value = false; }, 2000);
    emit('used');
  } catch {
    // fallback: 仅复制，不更新计数
    const ta = document.createElement('textarea');
    ta.value = renderedContent.value;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    copied.value = true;
    setTimeout(() => { copied.value = false; }, 2000);
  }
}
</script>
```

---

### Task 8: PromptTemplates 主页面

**Files:**
- Create: `web/client/src/views/PromptTemplates.vue`

- [ ] **Step 1: 创建主页面**

包含: PageHeader + 侧边栏分类 + 搜索 + 模板列表 + 创建/编辑/使用 Modal。

```vue
<template>
  <div class="relative">
    <PageHeader title="PROMPT_TEMPLATES" subtitle="TEMPLATE MANAGER" icon="◈">
      <template #actions>
        <div class="flex items-center gap-3">
          <input
            v-model="searchQuery"
            type="text"
            placeholder="搜索模板..."
            class="bg-[#0d1525] border border-white/10 rounded-lg px-3 py-1.5 text-xs font-mono text-white
                   w-48 focus:border-cyan-500/50 focus:outline-none"
            @input="handleSearch"
          />
          <Button variant="primary" @click="openCreateModal">+ 新建模板</Button>
        </div>
      </template>
    </PageHeader>

    <main class="relative z-10 max-w-7xl mx-auto px-6 py-6">
      <div class="flex gap-6">
        <!-- 侧边栏: 分类 -->
        <aside class="w-48 shrink-0 space-y-4">
          <div class="space-y-1">
            <button
              v-for="cat in sidebarCategories"
              :key="cat.key"
              @click="selectedCategory = cat.key"
              :class="['w-full text-left px-3 py-2 rounded text-xs font-mono transition-colors',
                selectedCategory === cat.key
                  ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/30'
                  : 'text-gray-400 hover:bg-white/5 border border-transparent']"
            >
              {{ cat.label }}
              <span v-if="cat.count > 0" class="ml-1 text-gray-600">({{ cat.count }})</span>
            </button>
          </div>

          <!-- 收藏过滤 -->
          <button
            @click="showFavorites = !showFavorites"
            :class="['w-full text-left px-3 py-2 rounded text-xs font-mono transition-colors',
              showFavorites
                ? 'bg-yellow-500/10 text-yellow-400 border border-yellow-500/30'
                : 'text-gray-400 hover:bg-white/5 border border-transparent']"
          >
            ★ 收藏
          </button>
        </aside>

        <!-- 主内容 -->
        <div class="flex-1 min-w-0">
          <!-- 加载状态 -->
          <div v-if="loading" class="flex justify-center py-20">
            <Spinner variant="dots" />
          </div>

          <!-- 空状态 -->
          <EmptyState
            v-else-if="templates.length === 0"
            icon="◈"
            title="NO TEMPLATES YET"
            description="Create your first prompt template to get started"
          >
            <template #actions>
              <Button variant="primary" @click="openCreateModal">创建模板</Button>
            </template>
          </EmptyState>

          <!-- 模板列表 -->
          <div v-else class="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <TransitionGroup name="list">
              <PromptCard
                v-for="template in templates"
                :key="template.id"
                :template="template"
                @use="openUseModal"
                @edit="openEditModal"
                @delete="handleDelete"
                @toggle-favorite="handleToggleFavorite"
              />
            </TransitionGroup>
          </div>

          <!-- 分页 -->
          <div v-if="totalPages > 1" class="flex justify-center mt-6">
            <Pagination
              :current-page="currentPage"
              :total-pages="totalPages"
              @change="currentPage = $event"
            />
          </div>
        </div>
      </div>
    </main>

    <!-- 创建/编辑 Modal -->
    <Modal v-if="showFormModal" @close="closeFormModal">
      <template #title>{{ editingTemplate ? '编辑模板' : '新建模板' }}</template>
      <PromptForm
        v-model="formData"
        :is-edit="!!editingTemplate"
        :error-message="formError"
        @submit="handleFormSubmit"
        @cancel="closeFormModal"
      />
    </Modal>

    <!-- 使用模板 Modal -->
    <Modal v-if="showUseModal" @close="closeUseModal">
      <template #title>使用模板: {{ usingTemplate?.name }}</template>
      <VariableFillForm
        :template="usingTemplate"
        @cancel="closeUseModal"
        @used="handleUsed"
      />
    </Modal>

    <!-- 删除确认 -->
    <ConfirmDialog
      v-if="showDeleteDialog"
      title="确认删除"
      :message="`确定要删除模板「${deletingTemplate?.name}」吗？此操作不可恢复。`"
      confirm-text="删除"
      variant="danger"
      @confirm="confirmDelete"
      @cancel="showDeleteDialog = false"
    />
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue';
import PageHeader from '../components/base/PageHeader.vue';
import Button from '../components/base/Button.vue';
import Spinner from '../components/base/Spinner.vue';
import EmptyState from '../components/base/EmptyState.vue';
import Modal from '../components/base/Modal.vue';
import ConfirmDialog from '../components/base/ConfirmDialog.vue';
import PromptCard from '../components/business/PromptCard.vue';
import PromptForm from '../components/business/PromptForm.vue';
import VariableFillForm from '../components/business/VariableFillForm.vue';
import Pagination from '../components/base/Pagination.vue';
import {
  listTemplates,
  createTemplate,
  updateTemplate,
  deleteTemplate,
  toggleFavorite,
  getCategories
} from '../api/prompt.js';

// State
const loading = ref(false);
const templates = ref([]);
const categories = ref([]);
const searchQuery = ref('');
const selectedCategory = ref(null);
const showFavorites = ref(false);
const currentPage = ref(1);
const pageSize = 20;

// Modal state
const showFormModal = ref(false);
const showUseModal = ref(false);
const showDeleteDialog = ref(false);
const editingTemplate = ref(null);
const usingTemplate = ref(null);
const deletingTemplate = ref(null);
const formData = ref({});
const formError = ref('');

// Computed
const totalPages = computed(() => Math.ceil(templates.value.length / pageSize) || 1);

const defaultCategories = [
  { key: null, label: '全部' },
  { key: 'coding', label: 'Coding' },
  { key: 'review', label: 'Review' },
  { key: 'docs', label: 'Docs' },
  { key: 'testing', label: 'Testing' },
  { key: 'custom', label: 'Custom' }
];

const sidebarCategories = computed(() => {
  const catMap = new Map(categories.value.map(c => [c.category, c.count]));
  return defaultCategories.map(dc => ({
    ...dc,
    count: dc.key ? (catMap.get(dc.key) || 0) : 0
  }));
});

// Methods
let searchTimeout = null;
function handleSearch() {
  clearTimeout(searchTimeout);
  searchTimeout = setTimeout(() => {
    currentPage.value = 1;
    fetchData();
  }, 300);
}

async function fetchData() {
  loading.value = true;
  try {
    const params = {};
    if (searchQuery.value) params.search = searchQuery.value;
    if (selectedCategory.value) params.category = selectedCategory.value;
    if (showFavorites.value) params.favorite = '1';
    params.page = currentPage.value;
    params.pageSize = pageSize;

    const result = await listTemplates(params);
    templates.value = result.items;

    // 更新分类
    const cats = await getCategories();
    categories.value = cats;
  } catch (err) {
    console.error('Failed to fetch templates:', err);
  } finally {
    loading.value = false;
  }
}

function openCreateModal() {
  editingTemplate.value = null;
  formData.value = {
    name: '',
    description: '',
    category: 'custom',
    content: '',
    variables: [],
    tags: []
  };
  formError.value = '';
  showFormModal.value = true;
}

function openEditModal(template) {
  editingTemplate.value = template;
  formData.value = { ...template };
  formError.value = '';
  showFormModal.value = true;
}

function closeFormModal() {
  showFormModal.value = false;
  editingTemplate.value = null;
}

async function handleFormSubmit() {
  formError.value = '';
  try {
    if (editingTemplate.value) {
      await updateTemplate(editingTemplate.value.id, formData.value);
    } else {
      await createTemplate(formData.value);
    }
    closeFormModal();
    fetchData();
  } catch (err) {
    formError.value = err.message;
  }
}

function openUseModal(template) {
  usingTemplate.value = template;
  showUseModal.value = true;
}

function closeUseModal() {
  showUseModal.value = false;
  usingTemplate.value = null;
}

async function handleUsed() {
  closeUseModal();
  fetchData();
}

function handleDelete(template) {
  deletingTemplate.value = template;
  showDeleteDialog.value = true;
}

async function confirmDelete() {
  if (!deletingTemplate.value) return;
  try {
    await deleteTemplate(deletingTemplate.value.id);
    showDeleteDialog.value = false;
    deletingTemplate.value = null;
    fetchData();
  } catch (err) {
    console.error('Failed to delete:', err);
  }
}

async function handleToggleFavorite(template) {
  try {
    await toggleFavorite(template.id);
    fetchData();
  } catch (err) {
    console.error('Failed to toggle favorite:', err);
  }
}

// Watchers
watch([selectedCategory, showFavorites], () => {
  currentPage.value = 1;
  fetchData();
});

// Lifecycle
onMounted(() => {
  fetchData();
});
</script>
```

---

### Task 9: 路由注册

**Files:**
- Modify: `web/client/src/router.js`

- [ ] **Step 1: 添加 Prompt 模板路由**

在 `router.js` 的 import 区域添加:

```javascript
import PromptTemplates from './views/PromptTemplates.vue';
```

在 `routes` 数组中添加:

```javascript
{ path: '/prompts', name: 'prompt-templates', component: PromptTemplates },
```

- [ ] **Step 2: 验证路由**

构建前端: `cd D:/GenericNodeConsole/web/client && pnpm build`
Expected: 构建成功，无错误

---

### Task 10: 集成测试与验收

- [ ] **Step 1: 启动完整服务**

```bash
cd D:/GenericNodeConsole/web/server && npm start
```

Expected: 服务器启动，数据库初始化成功

- [ ] **Step 2: 测试 API 端点**

```bash
# 创建模板
curl -X POST http://localhost:3001/api/prompts \
  -H "Content-Type: application/json" \
  -d '{"name":"代码审查","description":"全面代码审查","category":"review","content":"请审查 {{file_path}} 的 {{focus_area}}","tags":["review"]}'

# 获取列表
curl http://localhost:3001/api/prompts

# 获取分类
curl http://localhost:3001/api/prompts/categories

# 使用模板 (替换 <ID>)
curl -X POST http://localhost:3001/api/prompts/<ID>/use \
  -H "Content-Type: application/json" \
  -d '{"variables":{"file_path":"src/auth.js","focus_area":"安全性"}}'

# 切换收藏
curl -X PATCH http://localhost:3001/api/prompts/<ID>/favorite

# 删除模板
curl -X DELETE http://localhost:3001/api/prompts/<ID>
```

Expected: 所有端点正常响应

- [ ] **Step 3: 前端页面验证**

访问 `http://localhost:5173/prompts`（开发模式）
- 创建模板 → 列表显示 → 编辑 → 使用（变量填充）→ 收藏 → 删除
Expected: 完整流程无报错

- [ ] **Step 4: 提交**

```bash
git add web/server/src/db/schema/005_prompt_templates.sql \
        web/server/src/services/prompt.js \
        web/server/src/routes/prompt.js \
        web/server/src/index.js \
        web/client/src/api/prompt.js \
        web/client/src/views/PromptTemplates.vue \
        web/client/src/components/business/PromptCard.vue \
        web/client/src/components/business/PromptForm.vue \
        web/client/src/components/business/VariableFillForm.vue \
        web/client/src/router.js
git commit -m "feat(prompts): add prompt template manager MVP"
```

---

### Task 11 (后续): CLI 命令集成（Phase 2）

**Files:**
- Create: `cli/src/commands/prompt.mjs`
- Modify: `cli/src/index.mjs`

此任务在 MVP 验收通过后再实施。CLI 命令包括:
- `gnc prompt list` — 列出模板
- `gnc prompt show <name>` — 查看详情
- `gnc prompt use <name>` — 交互式使用模板
- `gnc prompt search <keyword>` — 搜索模板
