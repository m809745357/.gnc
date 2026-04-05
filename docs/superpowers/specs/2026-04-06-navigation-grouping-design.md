# 导航菜单分组设计

**日期**: 2026-04-06
**状态**: 已批准
**作者**: AI Assistant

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
- **触发方式**：鼠标悬停自动显示下拉菜单
- **关闭方式**：鼠标移开或点击外部区域
- **过渡动画**：200ms 淡入淡出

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
```

## 4. 技术实现

### 4.1 组件结构

```
App.vue
└── NavigationBar.vue (新建)
    ├── NavItem.vue (新建)
    │   ├── NavLabel.vue
    │   └── DropdownMenu.vue (新建)
    │       └── DropdownItem.vue (新建)
```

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
- **事件处理**: `mouseenter`/`mouseleave` (桌面), `click` (移动)
- **外部点击**: `onClickOutside` 关闭下拉
- **路由激活**: 使用 `useRoute` 检测当前路径，高亮对应菜单

## 5. 可访问性

- **ARIA 属性**: `aria-haspopup`, `aria-expanded`, `aria-controls`
- **键盘支持**: 完整键盘导航
- **焦点管理**: 下拉关闭后焦点返回触发元素
- **屏幕阅读器**: 清晰的菜单结构描述

## 6. 响应式设计

### 断点策略
- **≥1024px**: 完整导航 + 下拉菜单
- **768px-1023px**: 紧凑模式，缩小间距
- **<768px**: 汉堡菜单（可选项，暂不实现）

### 字体和间距
- 主菜单字体随视口缩放
- 下拉菜单最小点击区域 44×44px

## 7. 测试要点

- [ ] 桌面端悬停触发下拉
- [ ] 移动端点击触发下拉
- [ ] 点击外部关闭下拉
- [ ] 键盘 Tab/方向键导航
- [ ] 路由切换时高亮状态正确
- [ ] 下拉菜单不会触发页面滚动
- [ ] 多级菜单状态互斥（一次只能打开一个）

## 8. 未来扩展

- 可添加徽章提示（如通知数量）
- 支持自定义分组配置
- 支持拖拽调整菜单顺序
- 支持收藏常用功能

## 9. 实施清单

1. 创建 NavigationBar 组件
2. 创建 NavItem 组件
3. 创建 DropdownMenu 组件
4. 实现导航配置数据结构
5. 实现悬停/点击事件处理
6. 实现键盘导航
7. 添加 ARIA 属性
8. 更新 App.vue 集成新导航
9. 样式调整和动画优化
10. 测试和修复

## 10. 向后兼容

- 所有现有路由保持不变
- URL 结构不变
- 用户体验平滑过渡
