# Web 终端设计文档

**日期**: 2026-04-03
**版本**: 1.0
**作者**: AI Assistant

---

## 1. 概述

### 1.1 目标

在 GNC Web 管理后台中添加嵌入式终端功能，使用户能够通过浏览器界面直接操作本地 shell，提供类似 VS Code 集成终端的体验。

### 1.2 核心价值

- **便捷性**: 无需离开 Web 界面即可执行命令
- **多会话**: 支持多个命名会话，灵活切换
- **跨平台**: 统一体验，支持 Windows/Linux/macOS
- **真实体验**: 完整 PTY 支持，可运行交互式程序

---

## 2. 技术方案

### 2.1 技术选型

| 层级 | 技术 | 理由 |
|------|------|------|
| 前端渲染 | xterm.js | 成熟稳定的终端模拟器，VS Code 同款 |
| 后端 PTY | node-pty | 真实伪终端支持，全平台兼容 |
| 实时通信 | WebSocket (ws) | 双向低延迟数据流 |
| HTTP API | Express REST | 会话管理接口 |

### 2.2 架构设计

```
Browser                    Server                    PTY
┌─────────────┐           ┌─────────────┐         ┌─────────┐
│  xterm.js   │◄──WS─────►│TermServer  │◄───────►│ Session │
│  (渲染)     │  双向通信  │(路由/管理)  │  I/O    │ (Shell) │
└─────────────┘           └─────────────┘         └─────────┘
```

### 2.3 数据流

**客户端 → 服务端**:
```javascript
{ type: "input", sessionId: "uuid", data: "ls -la\n" }
{ type: "resize", sessionId: "uuid", cols: 80, rows: 24 }
```

**服务端 → 客户端**:
```javascript
{ type: "data", sessionId: "uuid", data: <buffer> }
{ type: "session_created", session: {...} }
{ type: "error", message: "...", code: "ERROR_CODE" }
```

---

## 3. 功能设计

### 3.1 核心功能

| 功能 | 描述 |
|------|------|
| 命令执行 | 支持 shell 命令输入与输出 |
| 彩色输出 | 完整 ANSI 转义序列支持 |
| 交互式程序 | 支持 vim、top、htop 等全屏应用 |
| 多会话 | 可创建多个命名会话，独立切换 |
| 自动清理 | 30 分钟无活动自动销毁会话 |

### 3.2 会话管理

**操作**:
- 创建新会话 (默认名称: 会话 N)
- 重命名会话 (双击标签)
- 切换会话 (点击标签)
- 关闭会话 (点击 × 按钮)

**存储**:
- 会话列表: 浏览器 localStorage
- 会话状态: 服务端内存 + PTY 进程
- 自动同步: WebSocket 实时推送

### 3.3 平台支持

| 平台 | 默认 Shell | 可选 Shell |
|------|-----------|-----------|
| Windows | PowerShell | CMD, Git Bash |
| Linux | Bash | Zsh, Fish |
| macOS | Zsh | Bash |

---

## 4. UI/UX 设计

### 4.1 布局

**独立页面布局** (`/terminal`):
```
┌────────────────────────────────────────────────────────┐
│ GNC    CONFIG  WORKSPACES  TOKEN  [TERMINAL]  NOTIFS  │ ← 导航
├────────────────────────────────────────────────────────┤
│ [默认会话 ×]  [后端开发 ×]  [数据库调试 ×]  [+ 新建]   │ ← 会话栏
├────────────────────────────────────────────────────────┤
│                                                        │
│ $ gnc list                                            │
│ Available configs:                                     │
│   - glm-pro                                            │
│   - default                                            │
│                                                        │
│ $ █                                                    │ ← 终端区
│                                                        │
└────────────────────────────────────────────────────────┘
```

### 4.2 视觉风格

遵循 GNC 赛博朋克设计系统:
- 主色: `#00f0ff` (青色)
- 背景: `#0a0e27`
- 字体: JetBrains Mono
- 特效: 发光边框、扫描线、脉冲光标

### 4.3 快捷键

| 快捷键 | 功能 |
|--------|------|
| `Ctrl+Shift+C` | 复制 |
| `Ctrl+Shift+V` | 粘贴 |
| `Ctrl+Shift++` | 放大字体 |
| `Ctrl+Shift+-` | 缩小字体 |
| `Ctrl+Shift+N` | 新建会话 |
| `Ctrl+Shift+W` | 关闭会话 |
| `Ctrl+Shift+T` | 清空终端 |

---

## 5. 文件结构

```
web/
├── client/src/
│   ├── views/
│   │   └── TerminalView.vue              # 终端页面组件
│   ├── composables/
│   │   └── useTerminal.js                # 终端逻辑复用
│   ├── api/
│   │   └── terminal.js                   # API 封装
│   └── router.js                         # 添加 /terminal 路由
│
└── server/src/
    ├── routes/
    │   └── terminal.js                   # REST API 路由
    ├── services/
    │   ├── terminal.js                   # WebSocket 服务
    │   └── terminal-session.js           # 会话管理类
    └── utils/
        └── pty-manager.js                # PTY 进程管理
```

---

## 6. API 接口

### 6.1 REST API

**创建会话**
```
POST /api/terminal/sessions
Body: { name?: string, shell?: string }
Response: { sessionId: string, name: string, shell: string }
```

**获取会话列表**
```
GET /api/terminal/sessions
Response: [{ sessionId, name, shell, createdAt }]
```

**关闭会话**
```
DELETE /api/terminal/sessions/:sessionId
Response: { success: true }
```

**重命名会话**
```
PUT /api/terminal/sessions/:sessionId/name
Body: { name: string }
Response: { success: true }
```

### 6.2 WebSocket 协议

**连接**: `ws://localhost:3000/terminal?sessionId=xxx`

**消息类型**:
- `input` - 用户输入
- `resize` - 终端大小调整
- `data` - 终端输出
- `session_created` - 会话创建通知
- `error` - 错误信息

---

## 7. 错误处理

### 7.1 错误类型

| 错误代码 | 场景 | 处理 |
|---------|------|------|
| `SESSION_NOT_FOUND` | 会话不存在/过期 | 提示用户新建会话 |
| `PTY_START_FAILED` | Shell 启动失败 | 显示错误，提供重试 |
| `SHELL_NOT_FOUND` | Shell 不存在 | 回退默认 shell |
| `WS_DISCONNECTED` | 网络断开 | 自动重连 |

### 7.2 日志记录

- 所有错误记录到服务端日志
- 包含: sessionId, timestamp, stack trace
- 便于调试和问题追踪

---

## 8. 安全考虑

### 8.1 本地访问

- 默认仅绑定 localhost
- 建议配合反向代理使用时添加认证

### 8.2 命令执行

- 完全开放执行任意命令（本地使用场景）
- 用户需自行承担风险

---

## 9. 测试策略

### 9.1 单元测试

- `TerminalSession` 类: 会话生命周期、PTY 启动、数据收发
- `TerminalServer`: WebSocket 连接、消息路由

### 9.2 集成测试

- 创建会话 → 连接 WebSocket → 发送命令 → 验证输出 → 清理

### 9.3 手动测试清单

- [ ] Windows PowerShell 基本命令
- [ ] Linux Bash 基本命令
- [ ] 彩色输出 (ls --color=auto)
- [ ] 交互式程序 (vim, top)
- [ ] 多会话切换
- [ ] 网络断线重连

---

## 10. 依赖清单

### 10.1 新增依赖

**客户端**:
```json
{
  "xterm": "^5.3.0",
  "xterm-addon-fit": "^0.8.0",
  "xterm-addon-web-links": "^0.9.0"
}
```

**服务端**:
```json
{
  "node-pty": "^1.0.0"
}
```

### 10.2 现有依赖

- `ws`: WebSocket 服务
- `express`: HTTP 服务
- `vue`: 前端框架

---

## 11. 实施计划

### 11.1 开发阶段

1. **Phase 1**: 基础架构
   - 搭建 WebSocket 服务
   - 实现会话管理类
   - 集成 xterm.js 前端

2. **Phase 2**: 核心功能
   - 实现命令执行
   - 添加会话管理
   - 实现自动清理

3. **Phase 3**: UI 完善
   - 赛博朋克样式应用
   - 会话切换器 UI
   - 快捷键支持

4. **Phase 4**: 测试与优化
   - 单元测试
   - 集成测试
   - 性能优化

### 11.2 估算工作量

- Phase 1: 2-3 小时
- Phase 2: 3-4 小时
- Phase 3: 2-3 小时
- Phase 4: 2-3 小时

**总计**: 约 9-13 小时

---

## 12. 验收标准

- [ ] 可在浏览器中执行 shell 命令
- [ ] 支持多会话创建和切换
- [ ] 支持交互式程序 (vim, top)
- [ ] 自动清理超时会话
- [ ] UI 符合 GNC 设计规范
- [ ] 跨平台兼容 (Windows/Linux/macOS)
- [ ] 测试覆盖率 > 70%

---

## 13. 附录

### 13.1 参考资料

- [xterm.js 官方文档](https://xtermjs.org/)
- [node-pty GitHub](https://github.com/microsoft/node-pty)
- GNC 设计系统: `web/client/src/styles/design-system.css`

### 13.2 变更历史

| 版本 | 日期 | 变更内容 |
|------|------|---------|
| 1.0 | 2026-04-03 | 初始设计文档 |
