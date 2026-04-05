<template>
  <div class="terminal-view gnc-bg-primary">
    <!-- 背景网格纹理 -->
    <div class="gnc-grid-background"></div>

    <!-- 扫描线效果 -->
    <div class="fixed inset-0 pointer-events-none opacity-5"
      style="background: repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(0,240,255,0.1) 2px, rgba(0,240,255,0.1) 4px);">
    </div>

    <!-- 主内容 -->
    <div class="relative z-10">
      <!-- 页面头部 -->
      <header class="relative z-10 mb-8">
        <div class="max-w-7xl mx-auto px-6">
          <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
            <!-- 标题区域 -->
            <div class="flex items-center gap-4">
              <div class="relative">
                <div class="absolute -inset-2 bg-[#00f0ff]/20 rounded-lg blur-md"></div>
                <div class="relative w-12 h-12 flex items-center justify-center bg-[#0d1525] border border-[#00f0ff]/40 rounded-lg">
                  <span class="text-[#00f0ff] text-2xl">⌘</span>
                </div>
              </div>
              <div>
                <h1 class="text-3xl font-bold text-white font-mono tracking-tight">
                  TERMINAL
                </h1>
                <div class="flex items-center gap-2 mt-1">
                  <span class="w-1.5 h-1.5 bg-[#00f0ff] animate-pulse"></span>
                  <span class="text-xs text-[#00f0ff]/60 font-mono">WEB SHELL ACCESS</span>
                </div>
              </div>
            </div>

            <!-- 操作按钮 -->
            <div class="flex items-center gap-3">
              <button
                @click="createNewSession"
                class="relative px-5 py-2.5 text-sm font-mono rounded bg-[#00f0ff]/10 text-[#00f0ff] border border-[#00f0ff]/30 hover:bg-[#00f0ff]/20 hover:border-[#00f0ff]/60 hover:shadow-[0_0_20px_rgba(0,240,255,0.3)] transition-all duration-300 overflow-hidden group"
              >
                <span class="relative z-10">+ NEW SESSION</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      <!-- 会话统计概览 -->
      <main class="relative z-10 max-w-7xl mx-auto px-6">
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <div class="overview-card active">
            <div class="overview-icon">▶</div>
            <div class="overview-content">
              <div class="overview-label">ACTIVE</div>
              <div class="overview-value">{{ activeCount }}</div>
            </div>
          </div>

          <div class="overview-card total">
            <div class="overview-icon">∑</div>
            <div class="overview-content">
              <div class="overview-label">TOTAL</div>
              <div class="overview-value">{{ sessions.length }}</div>
            </div>
          </div>

          <div class="overview-card shell">
            <div class="overview-icon">$</div>
            <div class="overview-content">
              <div class="overview-label">SHELL</div>
              <div class="overview-value">{{ currentShell }}</div>
            </div>
          </div>

          <div class="overview-card status">
            <div class="overview-icon">●</div>
            <div class="overview-content">
              <div class="overview-label">STATUS</div>
              <div class="overview-value">{{ connectionStatus }}</div>
            </div>
          </div>
        </div>

        <!-- 会话切换器 -->
        <div class="flex items-center gap-2 px-4 py-2 gnc-bg-elevated border-b border-[#00f0ff]/30">
          <div
            v-for="session in sessions"
            :key="session.sessionId"
            @click="switchSession(session.sessionId)"
            @dblclick="startRename(session)"
            class="session-tab"
            :class="{ 'session-tab-active': currentSessionId === session.sessionId }"
          >
            <!-- 左侧装饰条 -->
            <div class="session-tab-bar"></div>

            <span v-if="currentSessionId === session.sessionId" class="status-dot status-dot-active"></span>
            <span v-else class="status-dot"></span>

            <span v-if="renamingSession === session.sessionId" class="flex items-center gap-2">
              <input
                ref="renameInput"
                v-model="newSessionName"
                @blur="confirmRename"
                @keyup.enter="confirmRename"
                @keyup.esc="cancelRename"
                class="session-rename-input"
              >
            </span>
            <span v-else class="session-name">{{ session.name }}</span>

            <button
              @click.stop="closeSessionHandler(session.sessionId)"
              class="close-btn"
            >
              ×
            </button>
          </div>

          <!-- 新建会话按钮（小型） -->
          <button
            @click="createNewSession"
            class="session-tab-add"
          >
            +
          </button>
        </div>

        <!-- 终端区域 -->
        <div class="terminal-container">
          <!-- 顶部装饰线 -->
          <div class="terminal-decoration-line terminal-decoration-line-top"></div>

          <div class="terminal-wrapper">
            <div
              v-if="currentSessionId"
              class="absolute inset-0"
            >
              <TerminalSession
                ref="terminalRef"
                :session-id="currentSessionId"
                :active="true"
                @ready="onTerminalReady"
                @data="onTerminalData"
                @resize="onTerminalResize"
              />
            </div>

            <!-- 空状态 -->
            <div
              v-else
              class="empty-state"
            >
              <div class="relative mb-6">
                <div class="absolute -inset-4 bg-[#00f0ff]/10 rounded-full blur-xl"></div>
                <div class="relative w-24 h-24 flex items-center justify-center bg-[#0d1525] border-2 border-dashed border-[#00f0ff]/30 rounded-full">
                  <span class="text-4xl">⌘</span>
                </div>
              </div>
              <h3 class="text-xl text-white font-mono mb-2">NO ACTIVE SESSION</h3>
              <p class="text-gray-500 font-mono text-sm mb-6">Create a new session to start using the terminal</p>
              <button
                @click="createNewSession"
                class="gnc-btn gnc-btn-primary"
              >
                CREATE SESSION
              </button>
            </div>
          </div>

          <!-- 底部装饰线 -->
          <div class="terminal-decoration-line terminal-decoration-line-bottom"></div>
        </div>
      </main>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, nextTick, onMounted } from 'vue';
import { useTerminal } from '@/composables/useTerminal';
import TerminalSession from '@/components/business/TerminalSession.vue';

// 使用 terminal composable
const {
  sessions,
  currentSession,
  currentSessionId,
  loading,
  createSession,
  closeSession,
  renameSession,
  connect,
  sendInput,
  resize,
  setCurrentSession,
} = useTerminal();

const terminalRef = ref(null);
const renamingSession = ref(null);
const newSessionName = ref('');
const renameInput = ref(null);

// 计算属性
const activeCount = computed(() =>
  currentSessionId.value ? 1 : 0
);

const currentShell = computed(() => {
  if (currentSession.value) {
    return currentSession.value.shell.includes('powershell') ? 'PWSH' :
           currentSession.value.shell.includes('cmd') ? 'CMD' :
           currentSession.value.shell.includes('bash') ? 'BASH' : 'SHELL';
  }
  return 'NONE';
});

const connectionStatus = computed(() => {
  return currentSessionId.value ? 'ONLINE' : 'OFFLINE';
});

/**
 * 创建新会话
 */
async function createNewSession() {
  try {
    const session = await createSession();
    setCurrentSession(session.sessionId);
  } catch (error) {
    console.error('Failed to create session:', error);
  }
}

/**
 * 切换会话
 */
function switchSession(sessionId) {
  setCurrentSession(sessionId);
}

/**
 * 开始重命名
 */
function startRename(session) {
  renamingSession.value = session.sessionId;
  newSessionName.value = session.name;

  nextTick(() => {
    if (renameInput.value && renameInput.value.length > 0) {
      renameInput.value[0].focus();
      renameInput.value[0].select();
    }
  });
}

/**
 * 确认重命名
 */
async function confirmRename() {
  if (renamingSession.value && newSessionName.value.trim()) {
    await renameSession(renamingSession.value, newSessionName.value.trim());
  }
  cancelRename();
}

/**
 * 取消重命名
 */
function cancelRename() {
  renamingSession.value = null;
  newSessionName.value = '';
}

/**
 * 关闭会话处理器
 */
async function closeSessionHandler(sessionId) {
  await closeSession(sessionId);
}

/**
 * 终端就绪
 */
function onTerminalReady(terminal) {
  console.log('[TerminalView] Terminal 组件已就绪');
  // 不在这里建立连接，由 watch(currentSessionId) 统一管理
  // 避免重复连接
}

/**
 * 终端输入数据
 */
function onTerminalData(data) {
  console.log('[TerminalView] 收到终端数据:', JSON.stringify(data), '当前会话:', currentSessionId.value);
  if (currentSessionId.value) {
    sendInput(currentSessionId.value, data);
  } else {
    console.error('[TerminalView] 没有当前会话，无法发送输入');
  }
}

/**
 * 终端大小变化
 */
function onTerminalResize({ cols, rows }) {
  if (currentSessionId.value) {
    resize(currentSessionId.value, cols, rows);
  }
}

// 监听当前会话变化，重新连接
watch(currentSessionId, (newId, oldId) => {
  if (oldId) {
    // 断开旧连接（如果有）
    // WebSocket 会在内部处理重连
  }

  if (newId && terminalRef.value) {
    // 主动建立 WebSocket 连接
    console.log('[TerminalView] 会话切换到:', newId);
    connect(newId, {
      onData: (data) => {
        if (terminalRef.value) {
          terminalRef.value.write(data);
        }
      },
      onClose: () => {
        console.log('[TerminalView] WebSocket 连接关闭');
        if (currentSessionId.value === newId) {
          setCurrentSession(null);
        }
      },
      onError: (error) => {
        console.error('[TerminalView] WebSocket error:', error);
      },
    });
  }
});

// 组件挂载后，如果已有会话则设置当前会话
onMounted(async () => {
  await loadSessions();
  if (sessions.value.length > 0 && !currentSessionId.value) {
    setCurrentSession(sessions.value[0].sessionId);
  }
});

async function loadSessions() {
  // 简单的加载函数
  try {
    const { terminalApi } = await import('@/api/terminal');
    const data = await terminalApi.getSessions();
    sessions.value = data;
  } catch (err) {
    console.error('Failed to load sessions:', err);
  }
}
</script>

<style scoped>
/* 概览卡片 */
.overview-card {
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 1rem;
  background: rgba(13, 21, 37, 0.8);
  border: 1px solid rgba(0, 240, 255, 0.1);
  backdrop-filter: blur(10px);
  border-radius: 0.5rem;
  transition: all 0.3s ease;
}

.overview-card:hover {
  border-color: rgba(0, 240, 255, 0.2);
}

.overview-icon {
  width: 48px;
  height: 48px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1.5rem;
  background: rgba(0, 240, 255, 0.1);
  border: 1px solid rgba(0, 240, 255, 0.3);
  border-radius: 50%;
}

.overview-icon.active {
  color: #10b981;
  border-color: #10b981;
  background: rgba(16, 185, 129, 0.1);
}

.overview-icon.total {
  color: #00f0ff;
  border-color: #00f0ff;
}

.overview-icon.shell {
  color: #a855f7;
  border-color: #a855f7;
  background: rgba(168, 85, 247, 0.1);
}

.overview-icon.status {
  color: #6b7280;
  border-color: #6b7280;
}

.overview-value {
  font-family: 'Orbitron', sans-serif;
  font-size: 1.5rem;
  font-weight: 700;
  color: #ffffff;
}

.overview-label {
  font-size: 0.75rem;
  color: #6b7280;
  text-transform: uppercase;
  letter-spacing: 0.1em;
}

/* 会话标签 */
.session-tab {
  position: relative;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem 1rem;
  border: 1px solid transparent;
  border-radius: 0.375rem 0.375rem 0 0;
  cursor: pointer;
  transition: all 0.3s ease;
}

.session-tab::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  width: 3px;
  height: 100%;
  background: #6b7280;
  opacity: 0.3;
  transition: opacity 0.3s ease;
}

.session-tab:hover {
  background: rgba(0, 240, 255, 0.05);
}

.session-tab:hover::before {
  opacity: 0.6;
}

.session-tab-active {
  background: rgba(0, 240, 255, 0.15);
  border-color: rgba(0, 240, 255, 0.3);
}

.session-tab-active::before {
  background: #00f0ff;
  opacity: 1;
}

.session-tab-bar {
  position: absolute;
  bottom: -1px;
  left: 0;
  right: 0;
  height: 2px;
  background: transparent;
  transition: background 0.3s ease;
}

.session-tab-active .session-tab-bar {
  background: #00f0ff;
}

.status-dot {
  width: 8px;
  height: 8px;
  border: 1px solid #4b5563;
  border-radius: 50%;
}

.status-dot-active {
  width: 8px;
  height: 8px;
  background: #00f0ff;
  border-radius: 50%;
  animation: gnc-pulse 2s ease-in-out infinite;
}

.session-name {
  font-size: 0.875rem;
  font-family: var(--gnc-font-mono);
  color: #9ca3af;
}

.session-tab-active .session-name {
  color: #00f0ff;
}

.session-rename-input {
  background: #0a0e27;
  border: 1px solid rgba(0, 240, 255, 0.4);
  border-radius: 0.25rem;
  padding: 0.25rem 0.5rem;
  font-size: 0.875rem;
  color: #00f0ff;
  outline: none;
}

.session-rename-input:focus {
  border-color: #00f0ff;
}

.close-btn {
  opacity: 0;
  margin-left: 0.5rem;
  color: #4b5563;
  font-size: 1.25rem;
  line-height: 1;
  transition: all 0.3s ease;
}

.session-tab:hover .close-btn {
  opacity: 1;
}

.close-btn:hover {
  color: #ef4444;
}

.session-tab-add {
  padding: 0.5rem 1rem;
  font-size: 0.875rem;
  font-family: var(--gnc-font-mono);
  color: #6b7280;
  border: 1px dashed rgba(0, 240, 255, 0.3);
  border-radius: 0.375rem 0.375rem 0 0;
  cursor: pointer;
  transition: all 0.3s ease;
}

.session-tab-add:hover {
  color: #00f0ff;
  border-color: rgba(0, 240, 255, 0.6);
  background: rgba(0, 240, 255, 0.1);
}

/* 终端容器 */
.terminal-container {
  position: relative;
  background: rgba(13, 21, 37, 0.8);
  border: 1px solid rgba(0, 240, 255, 0.1);
  border-radius: 0.75rem;
  overflow: hidden;
  backdrop-filter: blur(10px);
}

.terminal-decoration-line {
  height: 2px;
  background: linear-gradient(90deg, transparent, rgba(0, 240, 255, 0.5), transparent);
}

.terminal-wrapper {
  position: relative;
  height: calc(100vh - 25rem);
  min-height: 400px;
}

/* 空状态 */
.empty-state {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}

/* 列表过渡动画 */
.session-tab {
  animation: slideIn 0.3s ease-out backwards;
}

@keyframes slideIn {
  from {
    opacity: 0;
    transform: translateY(-10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

/* 覆盖 xterm.js 默认样式 */
:deep(.xterm) {
  padding: 8px;
}

:deep(.xterm-viewport) {
  background-color: transparent !important;
}

:deep(.xterm-screen) {
  background-color: transparent !important;
}
</style>
