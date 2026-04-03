<template>
  <div class="terminal-view gnc-bg-primary">
    <!-- 背景网格纹理 -->
    <div class="gnc-grid-background"></div>

    <!-- 扫描线效果 -->
    <div class="fixed inset-0 pointer-events-none opacity-5"
      style="background: repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(0,240,255,0.1) 2px, rgba(0,240,255,0.1) 4px);">
    </div>

    <!-- 主内容 -->
    <div class="relative z-10 flex flex-col h-[calc(100vh-5rem)]">
      <!-- 会话切换器 -->
      <div class="flex items-center gap-2 px-4 py-2 gnc-bg-elevated border-b border-[#00f0ff]/30">
        <div
          v-for="session in sessions"
          :key="session.sessionId"
          @click="switchSession(session.sessionId)"
          @dblclick="startRename(session)"
          class="flex items-center gap-2 px-3 py-1.5 rounded cursor-pointer transition-all duration-300 group"
          :class="currentSessionId === session.sessionId
            ? 'bg-[rgba(0,240,255,0.2)] border border-[#00f0ff]/40 text-[#00f0ff]'
            : 'border border-transparent text-[var(--gnc-text-muted)] hover:bg-[rgba(0,240,255,0.1)]'"
        >
          <span v-if="currentSessionId === session.sessionId" class="w-2 h-2 bg-[#00f0ff] rounded-full animate-[gnc-pulse_2s_ease-in-out_infinite]"></span>
          <span v-else class="w-2 h-2 border border-[var(--gnc-text-dim)] rounded-full"></span>

          <span v-if="renamingSession === session.sessionId" class="flex items-center gap-2">
            <input
              ref="renameInput"
              v-model="newSessionName"
              @blur="confirmRename"
              @keyup.enter="confirmRename"
              @keyup.esc="cancelRename"
              class="bg-[#0a0e27] border border-[#00f0ff]/40 rounded px-2 py-0.5 text-sm text-[#00f0ff] outline-none focus:border-[#00f0ff]"
            >
          </span>
          <span v-else class="text-sm font-mono">{{ session.name }}</span>

          <button
            @click.stop="closeSessionHandler(session.sessionId)"
            class="opacity-0 group-hover:opacity-100 transition-opacity ml-1 text-[var(--gnc-text-dim)] hover:text-[var(--gnc-error)]"
          >
            ×
          </button>
        </div>

        <!-- 新建会话按钮 -->
        <button
          @click="createNewSession"
          class="px-3 py-1.5 text-sm font-mono rounded border border-dashed border-[#00f0ff]/30 text-[var(--gnc-text-muted)] hover:border-[#00f0ff]/60 hover:text-[#00f0ff] hover:bg-[rgba(0,240,255,0.1)] transition-all duration-300"
        >
          + 新建会话
        </button>

        <!-- 右侧状态 -->
        <div class="ml-auto flex items-center gap-2 text-xs font-mono text-[var(--gnc-text-muted)]">
          <span v-if="currentSession" class="flex items-center gap-2">
            <span class="w-2 h-2 bg-[#10b981] rounded-full"></span>
            {{ currentSession.shell }}
          </span>
        </div>
      </div>

      <!-- 终端区域 -->
      <div class="flex-1 relative overflow-hidden">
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
          class="absolute inset-0 flex items-center justify-center"
        >
          <div class="text-center">
            <p class="text-[var(--gnc-text-muted)] font-mono mb-4">无活动会话</p>
            <button
              @click="createNewSession"
              class="gnc-btn gnc-btn-primary"
            >
              创建新会话
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, nextTick, onMounted } from 'vue';
import { useTerminal } from '@/composables/useTerminal';
import TerminalSession from '@/components/TerminalSession.vue';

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
  console.log('Terminal ready:', terminal);

  // 建立 WebSocket 连接
  if (currentSessionId.value) {
    connect(currentSessionId.value, {
      onData: (data) => {
        if (terminalRef.value) {
          terminalRef.value.write(data);
        }
      },
      onClose: () => {
        // 会话关闭，切换到其他会话或清空
        if (currentSessionId.value) {
          setCurrentSession(null);
        }
      },
      onError: (error) => {
        console.error('WebSocket error:', error);
      },
    });
  }
}

/**
 * 终端输入数据
 */
function onTerminalData(data) {
  if (currentSessionId.value) {
    sendInput(currentSessionId.value, data);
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
  }

  if (newId && terminalRef.value) {
    // 终端组件会在 @ready 时建立连接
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
/* 覆盖 xterm.js 默认样式以符合 GNC 设计系统 */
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
