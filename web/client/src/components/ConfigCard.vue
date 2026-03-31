<!-- web/client/src/components/ConfigCard.vue -->
<template>
  <div class="bg-gray-100 dark:bg-gray-800 rounded-lg p-4 border border-gray-200 dark:border-gray-700 hover:border-blue-500 dark:hover:border-blue-500 transition-colors">
    <div class="flex justify-between items-start mb-3">
      <div>
        <h3 class="text-lg font-semibold flex items-center gap-2 text-gray-900 dark:text-white">
          {{ config.name }}
          <span v-if="config.isDefault" class="text-yellow-500 text-sm" title="默认配置">⭐ 默认</span>
        </h3>
        <p class="text-sm text-gray-600 dark:text-gray-400 mt-1">{{ config.model }}</p>
      </div>
    </div>

    <div class="flex flex-wrap gap-2 mt-4">
      <button
        @click="$emit('setDefault', config.name)"
        :disabled="config.isDefault"
        class="px-3 py-1.5 text-sm rounded transition-colors"
        :class="config.isDefault ? 'bg-gray-300 dark:bg-gray-700 text-gray-500 dark:text-gray-400 cursor-not-allowed' : 'bg-blue-500 hover:bg-blue-600 text-white'"
      >
        设为默认
      </button>
      <button
        @click="$emit('edit', config.name)"
        class="px-3 py-1.5 text-sm rounded bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-800 dark:text-white transition-colors"
      >
        编辑
      </button>
      <button
        @click="$emit('delete', config.name)"
        class="px-3 py-1.5 text-sm rounded bg-red-500 hover:bg-red-600 text-white transition-colors"
      >
        删除
      </button>
      <OpenTerminalButton
        :config-name="config.name"
        @select-workspace="$emit('openTerminal', config.name)"
        @not-registered="$emit('not-registered')"
      />
    </div>
  </div>
</template>

<script setup>
import OpenTerminalButton from './OpenTerminalButton.vue';

const props = defineProps({
  config: {
    type: Object,
    required: true,
    validator: (v) => v.name && typeof v.model === 'string' && typeof v.isDefault === 'boolean'
  }
});

defineEmits(['setDefault', 'edit', 'delete', 'openTerminal', 'not-registered']);
</script>