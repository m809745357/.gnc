<template>
  <Teleport to="body">
    <Transition
      enter-active-class="transition ease-out duration-200"
      enter-from-class="opacity-0"
      enter-to-class="opacity-100"
      leave-active-class="transition ease-in duration-150"
      leave-from-class="opacity-100"
      leave-to-class="opacity-0"
    >
      <div v-if="visible" class="fixed inset-0 z-50 flex items-center justify-center">
        <div class="absolute inset-0 bg-black/80 backdrop-blur-sm" @click="$emit('close')"></div>

        <Transition
          enter-active-class="transition ease-out duration-200"
          enter-from-class="opacity-0 scale-95"
          enter-to-class="opacity-100 scale-100"
          leave-active-class="transition ease-in duration-150"
          leave-from-class="opacity-100 scale-100"
          leave-to-class="opacity-0 scale-95"
        >
          <div v-if="visible" class="relative bg-[#0d1525]/95 backdrop-blur-xl rounded-lg border border-[#00f0ff]/30 w-full max-w-3xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
            <!-- 顶部装饰线 -->
            <div class="h-[2px] bg-gradient-to-r from-transparent via-[#00f0ff] to-transparent"></div>

            <!-- 头部 -->
            <div class="px-8 py-6 border-b border-[#00f0ff]/10 flex justify-between items-center">
              <div class="flex items-center gap-3">
                <div class="w-10 h-10 flex items-center justify-center bg-[#00f0ff]/10 border border-[#00f0ff]/30 rounded-lg">
                  <span class="text-[#00f0ff] text-xl">✏️</span>
                </div>
                <h2 class="text-xl font-semibold text-white font-mono tracking-wide">EDIT_CONFIG: {{ configName }}</h2>
              </div>
              <button @click="$emit('close')" class="text-gray-400 hover:text-[#00f0ff] transition-colors p-2">
                ✕
              </button>
            </div>

            <!-- 内容 -->
            <div class="p-8 flex-1 overflow-auto relative">
              <div v-if="loading" class="absolute inset-0 flex items-center justify-center bg-[#0d1525]/90 z-10">
                <div class="relative">
                  <div class="w-12 h-12 border-4 border-[#00f0ff]/20 rounded-full animate-spin"></div>
                  <div class="absolute top-0 left-0 w-12 h-12 border-4 border-[#00f0ff] rounded-full animate-spin border-t-transparent"></div>
                </div>
              </div>

              <div v-if="error" class="flex flex-col items-center justify-center py-12">
                <div class="text-6xl mb-4">⚠</div>
                <p class="text-red-400 font-mono">{{ error }}</p>
              </div>

              <div v-else class="space-y-6">
                <div>
                  <label class="block text-sm font-mono mb-3 text-[#00f0ff]/80 flex items-center gap-2">
                    <span class="text-[#00f0ff]">&gt;</span>
                    CONFIG_CONTENT_(JSON)
                  </label>
                  <div ref="editorContainer" class="h-80 border border-[#00f0ff]/20 rounded-lg overflow-hidden">
                    <div class="absolute bottom-0 left-0 right-0 h-[1px] bg-gradient-to-r from-[#00f0ff]/30 via-transparent to-transparent"></div>
                  </div>
                </div>

                <div v-if="errorMsg" class="flex items-center gap-2 p-4 bg-red-500/10 border border-red-500/30 rounded-lg">
                  <span class="text-red-500">✕</span>
                  <span class="text-red-400 font-mono text-sm">{{ errorMsg }}</span>
                </div>
              </div>
            </div>

            <!-- 底部 -->
            <div class="px-8 py-6 border-t border-[#00f0ff]/10 flex justify-end gap-3">
              <button
                @click="$emit('close')"
                class="relative px-6 py-2.5 text-sm font-mono rounded bg-white/5 text-gray-300 border border-gray-600/30 hover:bg-white/10 hover:border-gray-400/50 transition-all duration-300"
              >
                <span class="relative z-10">CANCEL</span>
              </button>
              <button
                @click="saveConfig"
                :disabled="saving"
                class="relative px-6 py-2.5 text-sm font-mono rounded bg-[#00f0ff]/10 text-[#00f0ff] border border-[#00f0ff]/30 hover:bg-[#00f0ff]/20 hover:border-[#00f0ff]/60 hover:shadow-[0_0_20px_rgba(0,240,255,0.3)] transition-all duration-300 overflow-hidden disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:shadow-none"
              >
                <span class="relative z-10">{{ saving ? 'SAVING...' : 'SAVE' }}</span>
              </button>
            </div>

            <!-- 底部装饰线 -->
            <div class="h-[2px] bg-gradient-to-r from-transparent via-[#00f0ff]/50 to-transparent"></div>
          </div>
        </Transition>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import { ref, watch, onBeforeUnmount } from 'vue';
import * as monaco from 'monaco-editor';

const props = defineProps(['visible', 'configName']);
const emit = defineEmits(['close', 'updated']);

const loading = ref(true);
const saving = ref(false);
const error = ref('');
const errorMsg = ref('');
const editorContainer = ref(null);
let editor = null;

async function initEditor() {
  try {
    loading.value = true;
    error.value = '';

    const res = await fetch(`/api/configs/${props.configName}`);
    if (!res.ok) {
      const data = await res.json();
      throw new Error(data.error || 'GET_CONFIG_FAILED');
    }
    const config = await res.json();

    if (!editorContainer.value) {
      throw new Error('EDITOR_CONTAINER_NOT_FOUND');
    }

    // 如果编辑器已存在，先销毁
    if (editor) {
      editor.dispose();
      editor = null;
    }

    editor = monaco.editor.create(editorContainer.value, {
      value: JSON.stringify(config, null, 2),
      language: 'json',
      theme: 'vs-dark',
      minimap: { enabled: false },
      fontSize: 14,
      automaticLayout: true,
      fontFamily: 'JetBrains Mono, monospace',
      padding: { top: 12, bottom: 12 }
    });

    // 自定义编辑器样式
    const editorElement = editorContainer.value.querySelector('.monaco-editor');
    if (editorElement) {
      editorElement.style.backgroundColor = '#0a0e27';
    }
  } catch (err) {
    error.value = err.message;
  } finally {
    loading.value = false;
  }
}

// 监听 visible 变化
watch(() => props.visible, async (isVisible) => {
  if (isVisible && props.configName) {
    // 等待 DOM 更新后初始化编辑器
    setTimeout(() => {
      initEditor();
    }, 100);
  }
});

onBeforeUnmount(() => {
  if (editor) {
    editor.dispose();
    editor = null;
  }
});

async function saveConfig() {
  errorMsg.value = '';
  try {
    const content = JSON.parse(editor.getValue());
    saving.value = true;
    const res = await fetch(`/api/configs/${props.configName}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(content)
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'SAVE_FAILED');
    }

    emit('updated');
  } catch (err) {
    if (err instanceof SyntaxError) {
      errorMsg.value = 'JSON_FORMAT_ERROR: ' + err.message;
    } else {
      errorMsg.value = err.message;
    }
  } finally {
    saving.value = false;
  }
}
</script>