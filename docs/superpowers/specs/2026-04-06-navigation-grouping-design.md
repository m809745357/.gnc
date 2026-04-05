# 导航菜单分组设计

**日期**: 2026-04-06
**状态**: 已修订 (v1.1)
**作者**: AI Assistant
**修订记录**:
- v1.0: 初始设计
- v1.1: 根据审查反馈完善 - 添加 z-index、移动端检测、焦点陷阱、测试要点、集成说明

## 1. 概述

将当前12个平铺的导航菜单项重新组织为5个功能分组，通过下拉菜单的方式展示子功能，解决导航栏过度拥挤的问题。

## 2. 问题陈述

### 当前状态
- 导航栏包含12个菜单项
- 在小屏幕上会溢出或换行
- 视觉上过于拥挤，缺乏层次感
- 难以快速定位功能

### 用户痛点
- 菜单太长，不易浏览
- 相关功能分散，不符合心智模型
- 扩展性差，新增功能会加剧拥挤

## 3. 设计方案

### 3.1 分组结构

| 主分组 | 图标 | 路由 | 子功能 |
|--------|------|------|--------|
| **监控** | 📊 | MONITOR | Dashboard (独立页面) |
| **配置** | ⚙️ | CONFIG | Config → /config<br>Workspaces → /workspaces<br>Notifications → /notifications<br>Prompts → /prompts<br>Extensions → /extensions |
| **数据** | 📈 | DATA | Token Stats → /stats<br>Dialogue Stats → /dialogue<br>Budget Manager → /budgets |
| **工具** | 🛠️ | TOOLS | Terminal → /terminal |
| **设计** | 🎨 | DESIGN | Components → /design<br>Business → /business-design |

### 3.2 交互设计

#### 桌面端
- **触发方式**：鼠标悬停自动显示下拉菜单（150ms 防抖延迟）
- **关闭方式**：鼠标移开或点击外部区域
- **过渡动画**：200ms 淡入淡出
- **首次访问提示**：在用户首次访问时显示简短提示，说明悬停可打开菜单

#### 移动端
- **触发方式**：点击展开下拉菜单
- **关闭方式**：点击外部区域或再次点击主菜单
- **触摸友好**：下拉项高度不小于 44px

#### 键盘导航
- 支持 Tab 键切换主菜单
- 方向键在子菜单间导航
- Esc 键关闭下拉菜单

### 3.3 视觉设计

#### 主菜单项
```
字体: 0.875rem monospace
间距: padding 0.5rem 1rem
颜色: 默认 #9ca3af, 激活 #00f0ff
指示器: 下拉菜单带 ▼ 符号
```

#### 下拉菜单
```
背景: rgba(15, 23, 42, 0.98)
边框: 1px solid rgba(0, 240, 255, 0.3)
圆角: 0 0 8px 8px
阴影: 无（保持扁平设计）
最小宽度: 180px
z-index: 60 (高于导航栏的 z-index: 50)
```

## 4. 技术实现

### 4.1 组件结构

```
App.vue
└── NavigationBar.vue (新建)
    ├── NavItem.vue (新建) - 主菜单项，包含标签和下拉逻辑
    └── DropdownMenu.vue (新建) - 下拉菜单容器
        └── DropdownItem.vue (新建) - 下拉菜单项
```

**组件简化原则**：保持扁平结构，NavLabel 内联在 NavItem 中，减少不必要的嵌套。

### 4.2 状态管理

```javascript
// 导航配置
const navigationGroups = [
  {
    id: 'monitor',
    label: 'MONITOR',
    icon: '📊',
    path: '/dashboard',
    children: null // 独立页面
  },
  {
    id: 'config',
    label: 'CONFIG',
    icon: '⚙️',
    path: null,
    children: [
      { label: 'Config List', path: '/config' },
      { label: 'Workspaces', path: '/workspaces' },
      { label: 'Notifications', path: '/notifications' },
      { label: 'Prompts', path: '/prompts' },
      { label: 'Extensions', path: '/extensions' }
    ]
  },
  // ... 其他分组
]
```

### 4.3 核心逻辑

- **下拉状态**: 使用 `ref` 管理当前打开的下拉菜单
- **移动端检测**: 通过 `window.matchMedia('(hover: none)')` 和触摸事件检测
- **事件处理**: `mouseenter`/`mouseleave` (桌面, 150ms 防抖), `click` (移动)
- **外部点击**: `onClickOutside` 关闭下拉
- **路由激活**: 使用 `useRoute` 检测当前路径，高亮对应菜单
- **焦点陷阱**: 下拉菜单打开时，焦点限制在菜单内，Tab 键循环遍历菜单项

## 5. 可访问性

- **ARIA 属性**: `aria-haspopup`, `aria-expanded`, `aria-controls`, `aria-label`
- **键盘支持**: 完整键盘导航（Tab, 方向键, Esc, Enter）
- **焦点管理**: 下拉关闭后焦点返回触发元素
- **焦点陷阱**: 下拉菜单打开时，焦点限制在菜单内，Tab 键循环遍历菜单项，不会跳出
- **屏幕阅读器**: 清晰的菜单结构描述，使用 `role="menu"` 和 `role="menuitem"`
- **颜色对比度**: 确保文本与背景对比度符合 WCAG AA 标准 (4.5:1)

## 6. 响应式设计

### 断点策略

| 断点 | 宽度 | 主菜单 | 下拉菜单 |
|------|------|--------|----------|
| **桌面** | ≥1024px | 完整显示 | 宽度 200px，居中对齐 |
| **平板** | 768-1023px | 字体 0.75rem，间距缩减 25% | 宽度 180px，左对齐 |
| **移动** | <768px | 汉堡菜单（v2 实现） | 全屏抽屉式 |

### 紧凑模式 (768-1023px)
```css
.nav-item {
  font-size: 0.75rem;
  padding: 0.4rem 0.75rem;
}
.dropdown-menu {
  min-width: 180px;
  left: 0;
}
```

### 字体和间距
- 主菜单使用 `clamp(0.75rem, 2vw, 0.875rem)` 响应式字体
- 下拉菜单最小点击区域 44×44px（符合 WCAG 标准）
- 下拉菜单在移动端全宽显示，从顶部展开

## 7. 测试要点

### 功能测试
- [ ] 桌面端悬停触发下拉
- [ ] 移动端点击触发下拉
- [ ] 点击外部关闭下拉
- [ ] 键盘 Tab/方向键导航
- [ ] 路由切换时高亮状态正确
- [ ] 下拉菜单不会触发页面滚动
- [ ] 多级菜单状态互斥（一次只能打开一个）
- [ ] 防抖延迟正确触发（150ms）

### 可访问性测试
- [ ] 屏幕阅读器测试（NVDA/JAWS/VoiceOver）
- [ ] 颜色对比度测试（符合 WCAG AA 标准）
- [ ] 键盘焦点陷阱测试
- [ ] ARIA 属性验证
- [ ] 触摸目标尺寸测试（最小 44×44px）

### 性能测试
- [ ] 下拉菜单渲染性能（大量菜单项时）
- [ ] 频繁打开/关闭内存泄漏测试
- [ ] 移动端滚动性能测试
- [ ] 首次渲染性能测试

## 8. 未来扩展

- 可添加徽章提示（如通知数量）
- 支持自定义分组配置
- 支持拖拽调整菜单顺序
- 支持收藏常用功能

## 9. 实施清单

### 阶段 1：基础组件 (1-2天)
1. 创建 NavigationBar 组件
2. 创建 NavItem 组件（含防抖逻辑）
3. 创建 DropdownMenu 组件（含焦点陷阱）
4. 创建 DropdownItem 组件
5. 实现导航配置数据结构

### 阶段 2：交互逻辑 (1-2天)
6. 实现悬停/点击事件处理（含 150ms 防抖）
7. 实现移动端检测逻辑
8. 实现键盘导航（Tab, 方向键, Esc）
9. 实现外部点击关闭
10. 实现路由激活高亮

### 阶段 3：样式与动画 (1天)
11. 添加 ARIA 属性
12. 实现下拉菜单动画（200ms 淡入淡出）
13. 实现 z-index 层级管理
14. 响应式样式适配（断点 768px, 1024px）

### 阶段 4：集成与测试 (1-2天)
15. 备份现有 App.vue
16. 更新 App.vue 集成新导航
17. 实现 feature flag 开关
18. 功能测试（所有测试点）
19. 可访问性测试
20. 性能测试
21. 修复发现的问题

### 阶段 5：发布准备 (1天)
22. 代码审查
23. 用户验收测试
24. 准备回滚方案
25. 文档更新
26. 发布上线

## 10. 与现有系统集成

### 主题系统集成
- 使用现有的 `useTheme` composable 获取主题变量
- 遵循现有的 CSS 变量命名规范 (`--gnc-*`)
- 保持与当前设计系统一致的视觉风格

### 组件集成
- **NotificationToast**: 确保 z-index (60) 不与下拉菜单冲突
- **Dashboard 全屏模式**: 在全屏时保持导航栏隐藏逻辑不变
- **Router**: 使用现有的 `vue-router` 配置，不修改路由结构

### 数据持久化
- 用户导航偏好（可选功能）保存到 `localStorage`
- 键名: `gnc-nav-preferences`
- 结构:
```json
{
  "favorites": ["/config", "/terminal"],
  "collapsedGroups": ["design"]
}
```

## 11. 向后兼容与回滚

### 向后兼容
- 所有现有路由保持不变
- URL 结构不变
- 用户体验平滑过渡

### 回滚计划
如果新导航出现问题，快速回滚步骤：
1. 保留 `App.vue` 旧版本为 `App.vue.backup`
2. 使用 feature flag 控制新导航启用状态
3. 在 `localStorage` 中添加 `gnc-use-new-nav` 开关
4. 出现问题时，通过设置开关为 `false` 立即回滚到旧导航

### 灰度发布（可选）
- 基于 user ID 或百分比逐步启用新导航
- 监控错误率和用户反馈
- 无问题后全量发布
