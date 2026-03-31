<template>
  <div>
    <div v-if="loading" class="text-center py-8">加载中...</div>
    <div v-else-if="error" class="text-center py-8 text-red-600">{{ error }}</div>
    <div v-else-if="configs.length === 0" class="text-center py-8 text-gray-500">
      暂无配置，点击右上角"新建配置"创建第一个配置
    </div>
    <div v-else class="grid gap-4">
      <div
        v-for="config in configs"
        :key="config.name"
        class="bg-white rounded-lg shadow p-6 flex justify-between items-center"
      >
        <div>
          <div class="flex items-center gap-2">
            <h3 class="text-lg font-semibold">{{ config.name }}</h3>
            <span v-if="config.isDefault" class="bg-green-100 text-green-800 text-xs px-2 py-1 rounded">
              默认
            </span>
          </div>
          <p class="text-sm text-gray-500 mt-1">模型: {{ config.model }}</p>
        </div>
        <div class="flex gap-2">
          <button
            v-if="!config.isDefault"
            @click="setDefault(config.name)"
            class="text-blue-600 hover:text-blue-800 text-sm px-3 py-1"
          >
            设为默认
          </button>
          <button
            @click="$emit('edit', config.name)"
            class="text-blue-600 hover:text-blue-800 text-sm px-3 py-1"
          >
            编辑
          </button>
          <button
            @click="$emit('delete', config.name)"
            class="text-red-600 hover:text-red-800 text-sm px-3 py-1"
          >
            删除
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';

defineEmits(['edit', 'delete']);

const configs = ref([]);
const loading = ref(true);
const error = ref('');

async function fetchConfigs() {
  try {
    const res = await fetch('/api/configs');
    if (!res.ok) throw new Error('获取配置列表失败');
    configs.value = await res.json();
  } catch (err) {
    error.value = err.message;
  } finally {
    loading.value = false;
  }
}

async function setDefault(name) {
  try {
    const res = await fetch('/api/default', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name })
    });
    if (!res.ok) throw new Error('设置默认配置失败');
    await fetchConfigs();
  } catch (err) {
    alert('设置失败: ' + err.message);
  }
}

onMounted(fetchConfigs);
</script>