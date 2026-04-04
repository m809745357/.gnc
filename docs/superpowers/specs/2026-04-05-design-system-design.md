# GNC Design System 设计方案

**日期:** 2026-04-05
**作者:** AI Assistant
**版本:** 1.0

---

## 概述

本文档描述了 GNC 配置管理系统的 Design System 页面的完整设计方案。该页面将作为一个集成的组件库展示和设计规范参考，为未来的页面开发提供统一的设计指导和可复用组件。

### 项目背景

GNC 项目目前已有良好的设计基础：
- 完整的 `design-system.css` 设计令牌系统
- 科幻/科技风格主题（青色 + 等宽字体 + 发光效果）
- 部分基础组件（Button、Card、Modal、Toast）

**目标:** 创建一个统一的 Design System 页面，整合所有组件、设计规范和使用指南。

---

## 整体架构

### 三层架构模式

```
┌─────────────────────────────────────────────────────────┐
│                   Design System Page                     │
│  (DesignSystem.vue - 单页应用，包含所有功能模块)          │
└─────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────┐
│                    Component Library                     │
│  ┌─────────────┐  ┌──────────────┐  ┌──────────────┐   │
│  │   Base      │  │   Business   │  │    Design    │   │
│  │ Components  │  │  Components  │  │  Components  │   │
│  └─────────────┘  └──────────────┘  └──────────────┘   │
└─────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────┐
│                    Theme System                          │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐   │
│  │   Theme      │  │   Design     │  │    Custom    │   │
│  │  Provider    │  │    Tokens    │  │   Themes     │   │
│  └──────────────┘  └──────────────┘  └──────────────┘   │
└─────────────────────────────────────────────────────────┘
```

### 关键设计原则

| 原则 | 说明 |
|------|------|
| **单一职责** | 每个组件专注一个功能 |
| **清晰边界** | Base/Business/Design 组件职责分明 |
| **易于扩展** | 新组件可轻松添加 |
| **主题驱动** | 所有样式通过主题系统控制 |

---

## 目录结构

```
web/client/src/
├── components/
│   ├── base/                    # 基础组件库（可复用）
│   │   ├── Button.vue           # 按钮
│   │   ├── Card.vue             # 卡片
│   │   ├── Input.vue            # 输入框
│   │   ├── Select.vue           # 下拉选择
│   │   ├── Checkbox.vue         # 复选框
│   │   ├── Radio.vue            # 单选框
│   │   ├── Modal.vue            # 模态框
│   │   ├── Toast.vue            # 提示消息
│   │   ├── Badge.vue            # 徽章/标签
│   │   ├── Avatar.vue           # 头像
│   │   ├── Divider.vue          # 分割线
│   │   ├── Spinner.vue          # 加载动画
│   │   └── index.js             # 统一导出
│   │
│   ├── business/                # 业务组件（项目特定）
│   │   ├── ConfigCard.vue
│   │   ├── WorkspaceCard.vue
│   │   ├── BudgetManager.vue
│   │   └── index.js
│   │
│   └── design/                  # Design 页面专用组件
│       ├── DesignSystem.vue     # 主页面
│       ├── TokenDisplay/        # Design Tokens 展示
│       │   ├── TokenTable.vue   # 简化表格
│       │   ├── TokenGrid.vue    # 详细卡片网格
│       │   └── ColorPicker.vue  # 颜色选择器
│       ├── ComponentShowcase/   # 组件展示
│       │   ├── ComponentCard.vue
│       │   ├── ComponentPlayground.vue
│       │   └── CodeViewer.vue
│       ├── UsageGuide/          # 使用指南
│       │   ├── BestPractices.vue
│       │   ├── ApiDocs.vue
│       │   ├── ResponsiveGuide.vue
│       │   └── TabNav.vue
│       └── ThemeSwitcher.vue    # 主题切换器
│
├── composables/
│   ├── useTheme.js              # 主题管理
│   ├── useComponentState.js     # 组件状态管理
│   └── useDesignTokens.js       # Design Tokens 管理
│
├── styles/
│   ├── design-system.css        # 现有设计系统
│   └── themes/                  # 主题文件
│       ├── index.css
│       ├── default.css          # 默认科幻主题
│       ├── light.css            # 浅色主题
│       └── purple.css           # 紫色主题
│
└── router.js                    # 添加 /design 路由
```

---

## 组件库设计

### 基础组件规范

每个基础组件遵循以下结构：

```vue
<template>
  <!-- 组件实现 -->
</template>

<script setup>
// 组件逻辑
defineProps({
  // 统一的 Props 命名规范
  variant: String,    // 变体
  size: String,       // 尺寸
  disabled: Boolean,  // 禁用状态
  loading: Boolean,   // 加载状态
  // ... 其他特定 props
})

defineEmits(['click', 'change', /* ... */])
</script>

<style scoped>
/* 使用 CSS 变量 */
/* 支持主题切换 */
</style>
```

### 组件标准化要求

| 要求 | 说明 |
|------|------|
| **Props 验证** | 使用 `validator` 确保传入值有效 |
| **事件命名** | 使用 kebab-case（如 `update:model-value`） |
| **样式隔离** | 使用 `scoped` 样式 |
| **主题支持** | 所有颜色/间距使用 CSS 变量 |
| **文档注释** | 每个 Props/Event 都有注释 |
| **TypeScript** | 可选：添加 `.d.ts` 类型定义 |

### 需要新建的基础组件

| 组件 | 用途 | 变体 |
|------|------|------|
| **Input** | 文本输入框 | default/error/success |
| **Select** | 下拉选择 | default/searchable/multi |
| **Checkbox** | 复选框 | default/switch |
| **Radio** | 单选框 | default/button-group |
| **Badge** | 徽章/标签 | primary/success/warning/error |
| **Avatar** | 头像 | default/with-status/group |
| **Divider** | 分割线 | horizontal/vertical |
| **Spinner** | 加载动画 | dots/bar/pulse |

---

## Design 页面设计

### 页面布局

Design System 页面采用混合模式组织内容：

```
┌────────────────────────────────────────────────────────────┐
│  [Logo] GNC Design System         [主题切换器] [语言]      │
├────────────────────────────────────────────────────────────┤
│  ┌──────────────────────────────────────────────────────┐ │
│  │  Design Tokens                        [展开/收起]     │ │
│  │  ┌────────────────────────────────────────────────┐  │ │
│  │  │  颜色  │  字体  │  间距  │  圆角  │  阴影      │  │ │
│  │  ├────────────────────────────────────────────────┤  │ │
│  │  │  [简化表格视图 - 默认]                       │  │ │
│  │  │  显示快速参考信息                             │  │ │
│  │  └────────────────────────────────────────────────┘  │ │
│  │  [点击展开查看详细卡片网格]                          │ │
│  └──────────────────────────────────────────────────────┘ │
│                                                            │
│  ┌──────────────────────────────────────────────────────┐ │
│  │  Components Showcase                                 │ │
│  │  ┌────────────────────────────────────────────────┐  │ │
│  │  │  [分类]  全部  按钮  输入  卡片  反馈  布局    │  │ │
│  │  ├────────────────────────────────────────────────┤  │ │
│  │  │  [组件卡片网格...]                             │  │ │
│  └──────────────────────────────────────────────────────┘ │
│                                                            │
│  ┌──────────────────────────────────────────────────────┐ │
│  │  Usage Guide                                         │ │
│  │  ┌────────────────────────────────────────────────┐  │ │
│  │  │  [最佳实践] [API文档] [响应式] [代码示例]      │  │ │
│  │  ├────────────────────────────────────────────────┤  │ │
│  │  │  [内容区域]                                    │  │ │
│  └──────────────────────────────────────────────────────┘ │
└────────────────────────────────────────────────────────────┘
```

### 组件展示卡片设计

每个组件展示卡片包含：

```
┌─────────────────────────────────────────────────────┐
│  Button                                             │
│  按钮组件，支持多种变体和尺寸                         │
├─────────────────────────────────────────────────────┤
│                                                      │
│  ┌─────────────────────────────────────────────┐    │
│  │              预览区域                         │    │
│  │  [Primary] [Secondary] [Success] [Warning]   │    │
│  │                                              │    │
│  │  [SM] [MD] [LG]                              │    │
│  └─────────────────────────────────────────────┘    │
│                                                      │
│  [▶ Playground]  [📋 代码]                         │
│                                                      │
│  ┌─────────────────────────────────────────────┐    │
│  │  Playground（展开时）                        │    │
│  │  Variant: [primary ▼]  Size: [md ▼]         │    │
│  │  Icon: [🔍]  Loading: [☐]                   │    │
│  │                                              │    │
│  │  [实时预览]                                  │    │
│  └─────────────────────────────────────────────┘    │
│                                                      │
│  ┌─────────────────────────────────────────────┐    │
│  │  代码示例（点击 📋 显示）                    │    │
│  │  <Button variant="primary" size="md">       │    │
│  │    Click me                                 │    │
│  │  </Button>                                  │    │
│  └─────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────┘
```

### 交互功能

**完整交互模式包含：**
1. **静态展示** - 展示每个组件的各种状态
2. **代码示例** - 旁边显示对应的代码片段
3. **Playground** - 实时调整组件属性
4. **实时预览** - 属性调整后立即生效
5. **代码生成** - 自动生成对应的代码
6. **一键复制** - 复制代码到剪贴板

---

## 主题系统设计

### 主题架构

```
┌─────────────────────────────────────────────────────────┐
│                   Theme Provider                        │
│  (提供主题上下文，管理当前激活主题)                      │
└─────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────┐
│                    Theme Registry                       │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  │
│  │   Default    │  │    Light     │  │    Purple    │  │
│  │  (Sci-Fi)    │  │  (Clean)     │  │  (Creative)  │  │
│  └──────────────┘  └──────────────┘  └──────────────┘  │
└─────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────┐
│                   Custom Themes                         │
│  (用户自定义主题，可保存/加载/导出)                      │
└─────────────────────────────────────────────────────────┘
```

### 预设主题

#### Default（Sci-Fi 深色）- 现有风格
```css
:root {
  --gnc-primary: #00f0ff;
  --gnc-bg-primary: #0a0e27;
  /* ... 现有配置 */
}
```

#### Light（浅色高对比）
```css
:root[data-theme="light"] {
  --gnc-primary: #0066cc;
  --gnc-bg-primary: #ffffff;
  --gnc-text-primary: #1a1a1a;
  /* 适配为浅色背景 */
}
```

#### Purple（创意紫色调）
```css
:root[data-theme="purple"] {
  --gnc-primary: #a855f7;
  --gnc-bg-primary: #0f0a1a;
  /* 保持深色背景，更换主色为紫色 */
}
```

### 主题切换器

```vue
<ThemeSwitcher>
  <!-- 下拉菜单 -->
  <select v-model="currentTheme">
    <option value="default">🌌 Sci-Fi (默认)</option>
    <option value="light">☀️ Light Mode</option>
    <option value="purple">🟣 Purple Creative</option>
    <option value="custom">⚙️ Custom...</option>
  </select>

  <!-- 自定义主题编辑器（选择 custom 时显示） -->
  <ThemeEditor v-if="isCustom" />
</ThemeSwitcher>
```

### 自定义主题功能

**Theme Editor 允许用户调整：**
- 主色调（颜色选择器）
- 背景色系（深色/浅色）
- 字体族
- 圆角大小
- 间距缩放

**功能：**
- 实时预览效果
- 保存为本地配置
- 导出 JSON
- 导入主题配置

---

## 数据流和状态管理

### 状态管理架构

```
┌─────────────────────────────────────────────────────────┐
│                    DesignSystem.vue                     │
│  (页面级组件，协调所有子组件)                            │
└─────────────────────────────────────────────────────────┘
         ↓                ↓                ↓
┌──────────────┐  ┌──────────────┐  ┌──────────────┐
│ useTheme()   │  │  useState()  │  │ useTokens()  │
│              │  │              │  │              │
│ 主题状态     │  │ 组件状态     │  │ Token 数据   │
│ - 当前主题   │  │ - Playground │  │ - 颜色表     │
│ - 自定义配置 │  │   属性       │  │ - 字体表     │
│              │  │ - 代码生成   │  │ - 间距表     │
└──────────────┘  └──────────────┘  └──────────────┘
```

### Composables

#### useTheme.js
```javascript
export function useTheme() {
  const currentTheme = ref('default')
  const customThemes = ref([])

  const setTheme = (theme) => {
    document.documentElement.setAttribute('data-theme', theme)
    currentTheme.value = theme
  }

  const saveCustomTheme = (themeConfig) => {
    // 保存到 localStorage
  }

  return {
    currentTheme,
    customThemes,
    setTheme,
    saveCustomTheme
  }
}
```

#### useComponentState.js
```javascript
export function useComponentState(componentName) {
  const props = ref({})
  const code = ref('')

  const updateProp = (key, value) => {
    props.value[key] = value
    generateCode()
  }

  const generateCode = () => {
    // 生成 Vue 模板代码
    code.value = `<${componentName} ${formatProps(props.value)} />`
  }

  return {
    props,
    code,
    updateProp
  }
}
```

#### useDesignTokens.js
```javascript
export function useDesignTokens() {
  const tokens = computed(() => ({
    colors: getTokenTable('colors'),
    typography: getTokenTable('typography'),
    spacing: getTokenTable('spacing'),
  }))

  const getTokenValue = (tokenName) => {
    return getComputedStyle(document.documentElement)
      .getPropertyValue(tokenName)
  }

  return {
    tokens,
    getTokenValue
  }
}
```

### 数据流向

**Playground 交互流程：**
```
用户调整属性 → updateProp() → props 更新
                              ↓
                         generateCode() → code 更新
                              ↓
                         [预览区域] 使用新 props 渲染
                         [代码区域] 显示生成的代码
```

**主题切换流程：**
```
用户选择主题 → setTheme() → 更新 data-theme 属性
                              ↓
                         CSS 变量自动切换
                              ↓
                         所有组件响应主题变化
```

---

## 技术实现细节

### 代码高亮

使用 **Prism.js** 或 **Shiki**：
```vue
<CodeViewer :code="generatedCode" language="vue" />
```

**功能：**
- 语法高亮
- 一键复制
- 显示行号
- 主题适配

### 实时代码生成

```javascript
function generateVueTemplate(componentName, props) {
  const propsStr = Object.entries(props)
    .filter(([_, v]) => v !== undefined && v !== '')
    .map(([k, v]) => {
      if (typeof v === 'boolean') return v ? k : ''
      if (typeof v === 'string') return `${k}="${v}"`
      return `:${k}="${v}"`
    })
    .filter(Boolean)
    .join(' ')

  return `<${componentName}${propsStr ? ' ' + propsStr : ''} />`
}
```

### 响应式处理

**断点系统：**
```css
:root {
  --gnc-breakpoint-sm: 640px;
  --gnc-breakpoint-md: 768px;
  --gnc-breakpoint-lg: 1024px;
  --gnc-breakpoint-xl: 1280px;
}
```

**Design 页面响应式布局：**
```css
.design-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: var(--gnc-spacing-6);
}

@media (max-width: 768px) {
  .design-grid {
    grid-template-columns: 1fr;
  }
}
```

### 性能优化

**组件懒加载：**
```javascript
const ComponentShowcase = defineAsyncComponent(() =>
  import('./components/design/ComponentShowcase.vue')
)
```

**虚拟滚动（大量组件时）：**
```vue
<RecycleScroller
  :items="components"
  :item-size="200"
  key-field="id"
>
  <template #default="{ item }">
    <ComponentCard :component="item" />
  </template>
</RecycleScroller>
```

### 路由配置

```javascript
{
  path: '/design',
  name: 'design-system',
  component: () => import('./components/design/DesignSystem.vue'),
  meta: {
    title: 'Design System',
    requiresAuth: false
  }
}
```

---

## 实施计划

### 一次性完整实现（方案 B）

按照本设计文档，一次性创建完整的设计系统，包括：

1. **组件库系统**
   - 创建 `components/base/` 目录结构
   - 重构和新建所有基础组件
   - 统一组件规范和接口

2. **Design 页面**
   - 实现 DesignSystem.vue 主页面
   - 实现 TokenDisplay、ComponentShowcase、UsageGuide 子模块
   - 实现完整交互功能

3. **主题系统**
   - 实现主题 Provider 和管理逻辑
   - 创建预设主题（Default/Light/Purple）
   - 实现自定义主题编辑器

4. **文档和测试**
   - 完善组件文档注释
   - 编写单元测试
   - 确保代码质量

---

## 成功标准

项目成功完成的标志：

- [ ] Design 页面可访问（`/design` 路由）
- [ ] 所有基础组件在 Component Showcase 中展示
- [ ] Design Tokens 以分层方式展示（表格 + 卡片网格）
- [ ] Playground 功能完整可用
- [ ] 代码生成和复制功能正常
- [ ] 使用指南包含所有内容（最佳实践/API文档/响应式）
- [ ] 主题系统完整（3个预设主题 + 自定义功能）
- [ ] 所有组件支持主题切换
- [ ] 响应式设计在各种屏幕尺寸下正常工作
- [ ] 代码通过 ESLint 检查
- [ ] 关键组件有单元测试覆盖

---

## 附录

### 技术栈

- **前端框架:** Vue 3 (Composition API)
- **构建工具:** Vite
- **样式:** Tailwind CSS + 自定义 CSS 变量
- **路由:** Vue Router 4
- **代码高亮:** Prism.js / Shiki
- **虚拟滚动:** vue-virtual-scroller（可选）

### 参考资源

- Vue 3 官方文档: https://vuejs.org/
- Tailwind CSS 文档: https://tailwindcss.com/
- 设计系统最佳实践: https://www.designsystems.com/

---

**文档版本:** 1.0
**最后更新:** 2026-04-05
