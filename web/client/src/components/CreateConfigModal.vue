<template>
  <div class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
    <div class="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[80vh] flex flex-col">
      <div class="px-6 py-4 border-b flex justify-between items-center">
        <h2 class="text-xl font-semibold">新建配置</h2>
        <button @click="$emit('close')" class="text-gray-500 hover:text-gray-700">✕</button>
      </div>
      <div class="p-6 flex-1 overflow-auto">
        <div class="mb-4">
          <label class="block text-sm font-medium text-gray-700 mb-1">配置名称</label>
          <input
            v-model="name"
            type="text"
            class="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            placeholder="my-config"
          />
          <p class="text-xs text-gray-500 mt-1">仅支持字母、数字、- 和 _</p>
        </div>
        <div class="mb-4">
          <label class="block text-sm font-medium text-gray-700 mb-1">配置内容 (JSON)</label>
          <div ref="editorContainer" class="h-64 border rounded-lg"></div>
        </div>
        <div v-if="errorMsg" class="text-red-600 text-sm mb-4">{{ errorMsg }}</div>
      </div>
      <div class="px-6 py-4 border-t flex justify-end gap-2">
        <button @click="$emit('close')" class="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg">
          取消
        </button>
        <button
          @click="createConfig"
          :disabled="saving"
          class="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
        >
          {{ saving ? '创建中...' : '创建' }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue';
import * as monaco from 'monaco-editor';

defineEmits(['close', 'created']);

const name = ref('');
const saving = ref(false);
const errorMsg = ref('');
const editorContainer = ref(null);
let editor = null;

const DEFAULT_CONFIG = {
  $schema: 'https://json.schemastore.org/claude-code-settings.json',
  model: 'glm-4.7',
  env: {},
  permissions: {
    allow: [],
    deny: []
  }
};

onMounted(() => {
  if (!editorContainer.value) return;

  editor = monaco.editor.create(editorContainer.value, {
    value: JSON.stringify(DEFAULT_CONFIG, null, 2),
    language: 'json',
    theme: 'vs-dark',
    minimap: { enabled: false },
    fontSize: 14,
    automaticLayout: true
  });
});

onBeforeUnmount(() => {
  if (editor) {
    editor.dispose();
    editor = null;
  }
});

async function createConfig() {
  errorMsg.value = '';
  if (!name.value.trim()) {
    errorMsg.value = '请输入配置名称';
    return;
  }
  if (!/^[a-zA-Z0-9_-]+$/.test(name.value)) {
    errorMsg.value = '配置名称格式不正确，仅允许字母、数字、- 和 _';
    return;
  }

  try {
    const content = JSON.parse(editor.getValue());
    saving.value = true;
    const res = await fetch('/api/configs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: name.value.trim(), content })
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || '创建失败');
    }

    emit('created');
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