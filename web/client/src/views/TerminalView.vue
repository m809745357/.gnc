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
      <PageHeader
        title="TERMINAL"
        subtitle="WEB SHELL ACCESS"
        icon="⌘"
      >
        <template #actions>
          <Button @click="createNewSession" variant="primary">
            + NEW SESSION
          </Button>
        </template>
      </PageHeader>

      <!-- 会话统计概览 -->
      <main class="relative z-10 max-w-7xl mx-auto px-6">
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <OverviewCard label="ACTIVE" :value="activeCount" variant="active">
            <template #icon>▶</template>
          </OverviewCard>
          <OverviewCard label="TOTAL" :value="sessions.length" variant="total">
            <template #icon>∑</template>
          </OverviewCard>
          <OverviewCard label="SHELL" :value="currentShell" variant="shell">
            <template #icon>$</template>
          </OverviewCard>
          <OverviewCard label="STATUS" :value="connectionStatus" variant="status">
            <template #icon>●</template>
          </OverviewCard>
        </div>

        <!-- 会话切换器 -->
        <div class="session-tabs">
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
            <EmptyState
              v-else
              icon="⌘"
              title="NO ACTIVE SESSION"
              description="Create a new session to start using the terminal"
            >
              <template #action>
                <Button @click="createNewSession" variant="primary">
                  CREATE SESSION
                </Button>
              </template>
            </EmptyState>
          </div>

          <!-- 底部装饰线 -->
          <div class="terminal-decoration-line terminal-decoration-line-bottom"></div>
        </div>
      </main>
    </div>

    <!-- 关闭会话确认对话框 -->
    <ConfirmDialog
      :show="showCloseConfirm"
      title="Close Terminal Session"
      :message="`Are you sure you want to close '${sessionToClose ? sessions.find(s => s.sessionId === sessionToClose)?.name : ''}'?`"
      type="warning"
      confirm-text="Close Session"
      cancel-text="Cancel"
      @confirm="confirmCloseSession"
      @cancel="cancelCloseSession"
      @close="cancelCloseSession"
    >
      <template #default>
        <div class="close-confirm-details">
          <p class="close-confirm-warning">
            ⚠ This action will terminate the session and close all running processes.
          </p>
          <p class="close-confirm-info">
            Any unsaved work or active commands will be lost.
          </p>
        </div>
      </template>
    </ConfirmDialog>
  </div>
</template>

<script setup>
import { ref, computed, watch, nextTick, onMounted } from 'vue'
import { useTerminal } from '@/composables/useTerminal'
import PageHeader from '@/components/base/PageHeader.vue'
import Button from '@/components/base/Button.vue'
import OverviewCard from '@/components/base/OverviewCard.vue'
import EmptyState from '@/components/base/EmptyState.vue'
import TerminalSession from '@/components/business/TerminalSession.vue'
import ConfirmDialog from '@/components/base/ConfirmDialog.vue'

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
} = useTerminal()

const terminalRef = ref(null)
const renamingSession = ref(null)
const newSessionName = ref('')
const renameInput = ref(null)
const targetSessionId = ref(null) // 目标连接的会话ID
const isConnecting = ref(false) // 是否正在连接

// 关闭会话确认对话框
const showCloseConfirm = ref(false)
const sessionToClose = ref(null)

// 终端数据缓存（用于在terminal未准备好时缓存WebSocket数据）
const terminalDataCache = ref([])
const isTerminalReady = ref(false)

// 计算属性
const activeCount = computed(() =>
  currentSessionId.value ? 1 : 0
)

const currentShell = computed(() => {
  if (currentSession.value) {
    return currentSession.value.shell.includes('powershell') ? 'PWSH' :
           currentSession.value.shell.includes('cmd') ? 'CMD' :
           currentSession.value.shell.includes('bash') ? 'BASH' : 'SHELL'
  }
  return 'NONE'
})

const connectionStatus = computed(() => {
  return currentSessionId.value ? 'ONLINE' : 'OFFLINE'
})

/**
 * 创建新会话
 */
async function createNewSession() {
  try {
    const session = await createSession()
    setCurrentSession(session.sessionId)
  } catch (error) {
    console.error('Failed to create session:', error)
  }
}

/**
 * 切换会话
 */
function switchSession(sessionId) {
  setCurrentSession(sessionId)
}

/**
 * 开始重命名
 */
function startRename(session) {
  renamingSession.value = session.sessionId
  newSessionName.value = session.name

  nextTick(() => {
    if (renameInput.value && renameInput.value.length > 0) {
      renameInput.value[0].focus()
      renameInput.value[0].select()
    }
  })
}

/**
 * 确认重命名
 */
async function confirmRename() {
  if (renamingSession.value && newSessionName.value.trim()) {
    await renameSession(renamingSession.value, newSessionName.value.trim())
  }
  cancelRename()
}

/**
 * 取消重命名
 */
function cancelRename() {
  renamingSession.value = null
  newSessionName.value = ''
}

/**
 * 关闭会话处理器
 */
async function closeSessionHandler(sessionId) {
  sessionToClose.value = sessionId
  showCloseConfirm.value = true
}

/**
 * 确认关闭会话
 */
async function confirmCloseSession() {
  if (sessionToClose.value) {
    await closeSession(sessionToClose.value)
    showCloseConfirm.value = false
    sessionToClose.value = null
  }
}

/**
 * 取消关闭会话
 */
function cancelCloseSession() {
  showCloseConfirm.value = false
  sessionToClose.value = null
}

/**
 * 建立WebSocket连接
 */
function establishConnection(sessionId) {
  if (!sessionId || isConnecting.value) {
    console.log('[TerminalView] 跳过连接: sessionId=', sessionId, 'isConnecting=', isConnecting.value)
    return
  }

  isConnecting.value = true
  console.log('[TerminalView] 建立WebSocket连接:', sessionId, 'terminal已存在:', !!terminalRef.value)

  // 清空之前的缓存
  terminalDataCache.value = []

  // 如果terminalRef已存在，说明terminal已经ready（虽然onTerminalReady可能不会再次触发）
  const terminalIsReady = !!terminalRef.value
  console.log('[TerminalView] terminal就绪状态:', terminalIsReady)
  isTerminalReady.value = terminalIsReady

  connect(sessionId, {
    onData: (data) => {
      if (terminalRef.value && isTerminalReady.value) {
        // Terminal已准备好，直接写入
        terminalRef.value.write(data)
      } else {
        // Terminal未准备好，缓存数据
        terminalDataCache.value.push(data)
      }
    },
    onClose: () => {
      console.log('[TerminalView] WebSocket 连接关闭')
      if (currentSessionId.value === sessionId) {
        setCurrentSession(null)
      }
    },
    onError: (error) => {
      console.error('[TerminalView] WebSocket error:', error)
    },
  })

  // 连接建立后重置标志
  nextTick(() => {
    isConnecting.value = false
  })
}

/**
 * 终端就绪
 */
function onTerminalReady(terminal) {
  console.log('[TerminalView] Terminal 组件已就绪, targetSessionId=', targetSessionId.value)
  isTerminalReady.value = true

  // 写入缓存的数据
  if (terminalDataCache.value.length > 0) {
    console.log('[TerminalView] 写入缓存的数据, 条数:', terminalDataCache.value.length)
    nextTick(() => {
      terminalDataCache.value.forEach(data => {
        if (terminalRef.value) {
          terminalRef.value.write(data)
        }
      })
      // 清空缓存
      terminalDataCache.value = []
    })
  }

  // Terminal组件准备好后，如果有待连接的会话ID，则建立连接
  if (targetSessionId.value) {
    establishConnection(targetSessionId.value)
  }
}

/**
 * 终端输入数据
 */
function onTerminalData(data) {
  console.log('[TerminalView] 收到终端数据:', JSON.stringify(data), '当前会话:', currentSessionId.value)
  if (currentSessionId.value) {
    sendInput(currentSessionId.value, data)
  } else {
    console.error('[TerminalView] 没有当前会话，无法发送输入')
  }
}

/**
 * 终端大小变化
 */
function onTerminalResize({ cols, rows }) {
  if (currentSessionId.value) {
    resize(currentSessionId.value, cols, rows)
  }
}

// 监听当前会话变化
watch(currentSessionId, (newId, oldId) => {
  console.log('[TerminalView] 会话变化:', { oldId, newId, terminalRef: !!terminalRef.value })
  targetSessionId.value = newId

  // 如果Terminal组件已准备好，立即建立连接
  if (newId && terminalRef.value) {
    establishConnection(newId)
    // 切换会话后自动聚焦终端
    nextTick(() => {
      if (terminalRef.value) {
        terminalRef.value.focus()
        terminalRef.value.fit()
      }
    })
  }
  // 如果Terminal组件还未准备好，onTerminalReady会触发连接
})

// 组件挂载后，如果已有会话则设置当前会话
onMounted(async () => {
  await loadSessions()
  if (sessions.value.length > 0 && !currentSessionId.value) {
    setCurrentSession(sessions.value[0].sessionId)
  }
})

async function loadSessions() {
  try {
    const { terminalApi } = await import('@/api/terminal')
    const data = await terminalApi.getSessions()
    sessions.value = data
  } catch (err) {
    console.error('Failed to load sessions:', err)
  }
}
</script>

<style scoped>
/* 会话标签 */
.session-tabs {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.5rem 1rem;
  background: rgba(10, 14, 39, 0.8);
  border: 1px solid rgba(0, 240, 255, 0.3);
  border-bottom: none;
  border-radius: 0.375rem 0.375rem 0 0;
  overflow-x: auto;
}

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
  flex-shrink: 0;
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

/* 关闭确认对话框样式 */
.close-confirm-details {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  margin-top: 0.5rem;
}

.close-confirm-warning {
  font-family: 'JetBrains Mono', monospace;
  font-size: 0.875rem;
  color: #ffd60a;
  background: rgba(255, 214, 10, 0.1);
  border: 1px solid rgba(255, 214, 10, 0.3);
  border-radius: 6px;
  padding: 0.75rem 1rem;
  margin: 0;
  text-align: left;
}

.close-confirm-info {
  font-family: 'JetBrains Mono', monospace;
  font-size: 0.8125rem;
  color: #9ca3af;
  margin: 0;
  text-align: left;
  line-height: 1.4;
}
</style>
