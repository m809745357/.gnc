<!-- web/client/src/components/OpenTerminalButton.vue -->
<template>
  <button
    @click="handleClick"
    class="px-3 py-1.5 text-sm rounded bg-blue-500 hover:bg-blue-600 text-white transition-colors"
    :disabled="loading"
    :class="{ 'opacity-50 cursor-not-allowed': loading }"
  >
    {{ loading ? '检查中...' : '在终端中打开' }}
  </button>
</template>

<script setup>
import { ref } from 'vue';
import { checkProtocolRegistered } from '@/api/workspace';

const props = defineProps({
  configName: { type: String, required: true }
});

const emit = defineEmits(['select-workspace', 'not-registered']);

const loading = ref(false);

async function handleClick() {
  loading.value = true;

  try {
    const registered = await checkProtocolRegistered();

    if (!registered) {
      emit('not-registered');
      return;
    }

    emit('select-workspace');
  } catch (e) {
    console.error('Failed to check protocol registration:', e);
    emit('select-workspace'); // 出错时仍然允许尝试
  } finally {
    loading.value = false;
  }
}
</script>