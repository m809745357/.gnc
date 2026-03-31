<template>
  <div class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
    <div class="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[80vh] flex flex-col">
      <div class="px-6 py-4 border-b flex justify-between items-center">
        <h2 class="text-xl font-semibold">编辑配置: {{ configName }}</h2>
        <button @click="$emit('close')" class="text-gray-500 hover:text-gray-700">✕</button>
      </div>
      <div class="p-6 flex-1 overflow-auto relative">
        <div v-if="loading" class="absolute inset-0 flex items-center justify-center bg-white bg-opacity-90 z-10">加载中...</div>
        <div v-if="error" class="text-red-600 text-center py-8">{{ error }}</div>
        <div v-else>
          <div class="mb-4">
            <label class="block text-sm font-medium text-gray-700 mb-1">配置内容 (JSON)</label>
            <div ref="editorContainer" class="h-64 border rounded-lg"></div>
          </div>
          <div v-if="errorMsg" class="text-red-600 text-sm mb-4">{{ errorMsg }}</div>
        </div>
      </div>
      <div class="px-6 py-4 border-t flex justify-end gap-2">
        <button @click="$emit('close')" class="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg">
          取消
        </button>
        <button
          @click="saveConfig"
          :disabled="saving"
          class="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
        >
          {{ saving ? '保存中...' : '保存' }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue';
import * as monaco from 'monaco-editor';

const props = defineProps(['configName']);
defineEmits(['close', 'updated']);

const loading = ref(true);
const saving = ref(false);
const error = ref('');
const errorMsg = ref('');
const editorContainer = ref(null);
let editor = null;

onMounted(async () => {
  try {
    const res = await fetch(`/api/configs/${props.configName}`);
    if (!res.ok) {
      const data = await res.json();
      throw new Error(data.error || '获取配置失败');
    }
    const config = await res.json();

    if (!editorContainer.value) {
      throw new Error('编辑器容器未找到');
    }

    editor = monaco.editor.create(editorContainer.value, {
      value: JSON.stringify(config, null, 2),
      language: 'json',
      theme: 'vs-dark',
      minimap: { enabled: false },
      fontSize: 14,
      automaticLayout: true
    });
  } catch (err) {
    error.value = err.message;
  } finally {
    loading.value = false;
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
      throw new Error(data.error || '保存失败');
    }

    emit('updated');
  } catch (err) {
    if (err instanceof SyntaxError) {
      errorMsg.value = 'JSON 格式错误: ' + err.message;
    } else {
      errorMsg.value = err.message;
    }
  } finally {
    saving.value = false;
  }
}
</script>