<template>
  <div ref="terminalRef" class="terminal-session" :class="{ 'terminal-active': active }"></div>
</template>

<script setup>
import { ref, onMounted, onUnmounted, watch, nextTick } from 'vue';
import { Terminal } from 'xterm';
import { FitAddon } from 'xterm-addon-fit';
import { WebLinksAddon } from 'xterm-addon-web-links';
import 'xterm/css/xterm.css';

const props = defineProps({
  sessionId: {
    type: String,
    required: true,
  },
  active: {
    type: Boolean,
    default: false,
  },
  options: {
    type: Object,
    default: () => ({}),
  },
});

const emit = defineEmits(['ready', 'data', 'close']);

const terminalRef = ref(null);
let terminal = null;
let fitAddon = null;
let ws = null;

// xterm.js 默认配置（符合 GNC 设计系统）
const defaultOptions = {
  theme: {
    background: '#0a0e27',
    foreground: '#00f0ff',
    cursor: '#00f0ff',
    cursorAccent: '#0a0e27',
    selection: 'rgba(0, 240, 255, 0.3)',
    black: '#0a0e27',
    red: '#ef4444',
    green: '#10b981',
    yellow: '#ff6b00',
    blue: '#3b82f6',
    magenta: '#a855f7',
    cyan: '#00f0ff',
    white: '#ffffff',
    brightBlack: '#4b5563',
    brightRed: '#ef4444',
    brightGreen: '#10b981',
    brightYellow: '#fbbf24',
    brightBlue: '#60a5fa',
    brightMagenta: '#c084fc',
    brightCyan: '#22d3ee',
    brightWhite: '#ffffff',
  },
  fontFamily: '"JetBrains Mono", "SF Mono", "Monaco", "Inconsolata", monospace',
  fontSize: 14,
  lineHeight: 1.2,
  cursorBlink: true,
  cursorStyle: 'block',
  scrollback: 1000,
  allowTransparency: true,
};

/**
 * 初始化终端
 */
function initTerminal() {
  if (!terminalRef.value) return;

  // 创建 Terminal 实例
  terminal = new Terminal({
    ...defaultOptions,
    ...props.options,
  });

  // 添加插件
  fitAddon = new FitAddon();
  terminal.loadAddon(fitAddon);
  terminal.loadAddon(new WebLinksAddon());

  // 挂载到 DOM
  terminal.open(terminalRef.value);

  // 适应容器大小
  nextTick(() => {
    fitAddon.fit();
  });

  // 监听用户输入
  terminal.onData((data) => {
    console.log('[TerminalSession] 用户输入:', JSON.stringify(data), 'charCode:', data.charCodeAt(0));
    emit('data', data);
  });

  // 监听终端大小变化
  terminal.onResize(({ cols, rows }) => {
    // 通过 emit 通知父组件
    emit('resize', { cols, rows });
  });

  emit('ready', terminal);
}

/**
 * 写入数据到终端
 */
function write(data) {
  if (terminal) {
    terminal.write(data);
  }
}

/**
 * 聚焦终端
 */
function focus() {
  if (terminal) {
    terminal.focus();
  }
}

/**
 * 调整大小
 */
function fit() {
  if (fitAddon) {
    fitAddon.fit();
  }
}

// 监听 sessionId 变化
watch(() => props.sessionId, () => {
  if (terminal) {
    terminal.clear();
  }
});

// 监听 active 状态变化
watch(() => props.active, (isActive) => {
  if (isActive) {
    nextTick(() => {
      fit();
      focus();
    });
  }
});

onMounted(() => {
  initTerminal();

  // 监听窗口大小变化
  window.addEventListener('resize', fit);
});

onUnmounted(() => {
  if (terminal) {
    terminal.dispose();
  }
  window.removeEventListener('resize', fit);
});

// 暴露方法给父组件
defineExpose({
  write,
  focus,
  fit,
  terminal: () => terminal,
});
</script>

<style scoped>
.terminal-session {
  width: 100%;
  height: 100%;
  padding: 8px;
}

.terminal-session :deep(.xterm) {
  width: 100%;
  height: 100%;
}

.terminal-session :deep(.xterm-viewport) {
  background-color: #0a0e27 !important;
}

/* 扫描线效果 */
.terminal-active::before {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  opacity: 0.05;
  background: repeating-linear-gradient(
    0deg,
    transparent,
    transparent 2px,
    rgba(0, 240, 255, 0.1) 2px,
    rgba(0, 240, 255, 0.1) 4px
  );
  z-index: 1;
}
</style>
