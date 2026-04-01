<template>
  <button
    @click="handleClick"
    class="relative px-4 py-2 text-sm font-mono rounded bg-green-500/10 text-green-400 border border-green-500/30 hover:bg-green-500/20 hover:border-green-500/60 hover:shadow-[0_0_20px_rgba(16,185,129,0.2)] transition-all duration-300 overflow-hidden"
    :disabled="loading"
    :class="{ 'opacity-50 cursor-not-allowed': loading }"
  >
    <span class="relative z-10 flex items-center gap-2">
      <span v-if="loading" class="w-3 h-3 border-2 border-green-500/30 border-t-green-500 rounded-full animate-spin"></span>
      <span>{{ loading ? 'CHECKING...' : 'OPEN_TERMINAL' }}</span>
    </span>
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