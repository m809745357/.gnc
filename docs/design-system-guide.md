# GNC 设计系统使用指南

## 概述

GNC (GENERIC NODE CONSOLE) 采用统一的赛博朋克科技风格设计系统，所有组件都应遵循此规范。

## 设计原则

- **一致性优先**：所有组件使用相同的颜色、字体、间距
- **科技感**：使用等宽字体、发光效果、网格背景
- **层次清晰**：通过透明度、边框、阴影区分层级

## 设计令牌 (Design Tokens)

### 颜色

```css
/* 主色调 - 使用 CSS 变量 */
--gnc-primary: #00f0ff;
--gnc-primary-dim: rgba(0, 240, 255, 0.1);
--gnc-primary-border: rgba(0, 240, 255, 0.3);

/* 背景色 */
--gnc-bg-primary: #0a0e27;
--gnc-bg-secondary: #0d1525;

/* 文本色 */
--gnc-text-primary: #ffffff;
--gnc-text-secondary: #9ca3af;
--gnc-text-muted: #6b7280;
```

### 字体

```css
--gnc-font-display: 'Orbitron', sans-serif;  /* 标题 */
--gnc-font-mono: 'JetBrains Mono', monospace;  /* 正文/代码 */
```

### 间距

```css
--gnc-spacing-2: 0.5rem;   /* 8px */
--gnc-spacing-4: 1rem;     /* 16px */
--gnc-spacing-6: 1.5rem;   /* 24px */
```

## 核心组件

### 1. PageHeader - 页面头部

```vue
<PageHeader
  title="CONFIG_MANAGER"
  subtitle="GNC CONFIGURATION SYSTEM"
  icon="⚙"
>
  <template #actions>
    <Button variant="primary">+ NEW CONFIG</Button>
    <Button variant="secondary">WORKSPACES</Button>
  </template>
</PageHeader>
```

**Props:**
| 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| title | String | - | 页面标题 |
| subtitle | String | '' | 副标题 |
| icon | String | '' | 图标 |
| variant | String | 'default' | 'default' \| 'compact' \| 'minimal' |

**Slots:**
- `actions` - 右侧操作按钮

---

### 2. Card - 卡片

```vue
<Card
  :clickable="true"
  status="active"
  size="md"
  @click="handleClick"
>
  <h3>卡片标题</h3>
  <p>卡片内容</p>
</Card>
```

**Props:**
| 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| clickable | Boolean | false | 是否可点击 |
| hoverable | Boolean | true | 是否显示悬停效果 |
| status | String | '' | 状态指示器 |
| size | String | 'md' | 'sm' \| 'md' \| 'lg' |

**Status 选项:** `'active' | 'warning' | 'error' | 'disabled' | ''`

**Events:**
- `click` - 点击事件

---

### 3. Button - 按钮

```vue
<!-- 基础按钮 -->
<Button variant="primary" @click="handleClick">
  点击我
</Button>

<!-- 带图标 -->
<Button icon="+" variant="primary">
  新建
</Button>

<!-- 加载状态 -->
<Button loading variant="primary">
  保存中...
</Button>

<!-- 路由链接 -->
<Button to="/workspaces" tag="router-link" variant="secondary">
  工作区
</Button>
```

**Props:**
| 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| variant | String | 'primary' | 按钮变体 |
| size | String | 'md' | 'sm' \| 'md' \| 'lg' |
| disabled | Boolean | false | 是否禁用 |
| loading | Boolean | false | 加载状态 |
| block | Boolean | false | 是否全宽 |
| icon | String | '' | 左侧图标 |
| iconRight | String | '' | 右侧图标 |
| to | String/Object | null | 链接地址 |
| tag | String | 'button' | 'button' \| 'router-link' \| 'a' |

**Variant 选项:**
- `primary` - 主要按钮（青色）
- `secondary` - 次要按钮（灰色）
- `warning` - 警告按钮（橙色）
- `error` - 危险按钮（红色）
- `ghost` - 幽灵按钮（透明）
- `default` - 默认按钮（灰色）

---

## 通用 CSS 类

设计系统包含一些实用类，可以直接使用：

```vue
<div class="gnc-text-display">标题文字</div>
<div class="gnc-text-mono">等宽文字</div>
<div class="gnc-text-secondary">次要文字</div>

<div class="gnc-bg-primary">主背景</div>
<div class="gnc-bg-elevated">提升背景（带模糊）</div>

<div class="gnc-border">带边框</div>
<div class="gnc-glow-md">发光效果</div>
```

---

## 动画关键帧

```css
/* 脉冲动画 */
animation: gnc-pulse 2s ease-in-out infinite;

/* 发光动画 */
animation: gnc-glow 2s ease-in-out infinite;

/* 淡入动画 */
animation: gnc-fade-in 0.3s ease-out forwards;

/* 旋转动画 */
animation: gnc-spin 1s linear infinite;
```

---

## 组件迁移指南

### 从旧组件迁移到新设计系统

#### 1. 页面头部

**旧代码:**
```vue
<header class="relative z-10 mb-8">
  <div class="max-w-7xl mx-auto px-6">
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
      <div class="flex items-center gap-4">
        <div class="relative">
          <div class="absolute -inset-2 bg-[#00f0ff]/20 rounded-lg blur-md"></div>
          <div class="relative w-12 h-12 flex items-center justify-center bg-[#0d1525] border border-[#00f0ff]/40 rounded-lg">
            <span class="text-[#00f0ff] text-2xl">⚙</span>
          </div>
        </div>
        <!-- ... -->
      </div>
    </div>
  </div>
</header>
```

**新代码:**
```vue
<PageHeader
  title="CONFIG_MANAGER"
  subtitle="GNC CONFIGURATION SYSTEM"
  icon="⚙"
>
  <template #actions>
    <!-- 按钮放在这里 -->
  </template>
</PageHeader>
```

#### 2. 按钮

**旧代码:**
```vue
<button class="relative px-5 py-2.5 text-sm font-mono rounded bg-[#00f0ff]/10 text-[#00f0ff] border border-[#00f0ff]/30 hover:bg-[#00f0ff]/20 hover:border-[#00f0ff]/60 hover:shadow-[0_0_20px_rgba(0,240,255,0.3)] transition-all duration-300">
  点击
</button>
```

**新代码:**
```vue
<Button variant="primary">点击</Button>
```

#### 3. 卡片

**旧代码:**
```vue
<div class="group relative bg-[#0d1525]/80 backdrop-blur-sm rounded-lg border border-[#00f0ff]/20 hover:border-[#00f0ff]/60 transition-all duration-300 overflow-hidden">
  <!-- 内容 -->
</div>
```

**新代码:**
```vue
<Card>
  <!-- 内容 -->
</Card>
```

---

## 布局模式

### 标准页面布局

```vue
<template>
  <div class="relative">
    <!-- 页面头部 -->
    <PageHeader title="PAGE_TITLE" icon="icon">
      <template #actions>
        <Button>操作</Button>
      </template>
    </PageHeader>

    <!-- 主内容区 -->
    <main class="relative z-10 max-w-7xl mx-auto px-6">
      <!-- 内容 -->
    </main>
  </div>
</template>
```

### 网格布局

```vue
<div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
  <Card v-for="item in items" :key="item.id">
    <!-- 卡片内容 -->
  </Card>
</div>
```

---

## 响应式断点

- `sm:` - 640px
- `md:` - 768px
- `lg:` - 1024px
- `xl:` - 1280px

---

## 注意事项

1. **颜色统一**：始终使用 `--gnc-primary` 而不是直接写 `#00f0ff`
2. **字体选择**：标题用 `var(--gnc-font-display)`，正文用 `var(--gnc-font-mono)`
3. **间距规范**：使用 `var(--gnc-spacing-*)` 而不是硬编码像素值
4. **动画时长**：使用 `var(--gnc-duration-*)` 而不是直接写毫秒数
5. **Z-Index**：使用预定义的层级变量 `var(--gnc-z-*)`

---

## 待迁移组件

以下组件需要迁移到新设计系统：

- [x] App.vue
- [ ] ConfigList.vue
- [ ] ConfigCard.vue
- [ ] WorkspaceList.vue
- [ ] WorkspaceCard.vue
- [ ] TokenStats.vue - 部分使用新样式
- [ ] BudgetManager.vue - 部分使用新样式
- [ ] CreateConfigModal.vue
- [ ] EditConfigModal.vue
- [ ] 其他模态框组件
