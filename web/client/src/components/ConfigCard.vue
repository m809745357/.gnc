<template>
  <div class="group relative bg-[#0d1525]/80 backdrop-blur-sm rounded-lg border border-[#00f0ff]/20 hover:border-[#00f0ff]/60 transition-all duration-300 overflow-hidden">
    <!-- 光效背景 -->
    <div class="absolute inset-0 bg-gradient-to-br from-[#00f0ff]/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
    <!-- 扫描线 -->
    <div class="absolute inset-0 opacity-5 pointer-events-none" style="background: repeating-linear-gradient(0deg, transparent, transparent 1px, rgba(0,240,255,0.1) 1px, rgba(0,240,255,0.1) 2px); background-size: 100% 4px;"></div>

    <!-- 左边框装饰 -->
    <div class="absolute left-0 top-0 bottom-0 w-[1px] bg-gradient-to-b from-transparent via-[#00f0ff]/40 to-transparent"></div>

    <div class="relative p-6">
      <!-- 顶部信息 -->
      <div class="flex justify-between items-start mb-4">
        <div class="flex-1">
          <div class="flex items-center gap-3 mb-2">
            <h3 class="text-xl font-semibold font-mono text-white tracking-wide">{{ config.name }}</h3>
            <span v-if="config.isDefault" class="flex items-center gap-1 px-2 py-0.5 text-xs font-mono bg-[#ff6b00]/20 text-[#ff6b00] border border-[#ff6b00]/30 rounded">
              <span class="w-1.5 h-1.5 bg-[#ff6b00] animate-pulse"></span>
              DEFAULT
            </span>
          </div>
          <div class="flex items-center gap-2 text-sm">
            <span class="text-[#00f0ff]/60 font-mono">&gt;</span>
            <p class="text-gray-400 font-mono">{{ config.model }}</p>
          </div>
        </div>
      </div>

      <!-- 分隔线 -->
      <div class="my-4 h-px bg-gradient-to-r from-[#00f0ff]/30 via-transparent to-transparent"></div>

      <!-- 按钮组 -->
      <div class="flex flex-wrap gap-2">
        <button
          @click="$emit('setDefault', config.name)"
          :disabled="config.isDefault"
          class="relative px-4 py-2 text-sm font-mono rounded transition-all duration-300 overflow-hidden group/btn"
          :class="config.isDefault
            ? 'bg-gray-800/50 text-gray-500 cursor-not-allowed border border-gray-700'
            : 'bg-[#00f0ff]/10 text-[#00f0ff] border border-[#00f0ff]/30 hover:bg-[#00f0ff]/20 hover:border-[#00f0ff]/60 hover:shadow-[0_0_20px_rgba(0,240,255,0.2)]'"
        >
          <span class="relative z-10">SET DEFAULT</span>
        </button>
        <button
          @click="$emit('edit', config.name)"
          class="relative px-4 py-2 text-sm font-mono rounded bg-white/5 text-gray-300 border border-gray-600/30 hover:bg-white/10 hover:border-gray-400/50 transition-all duration-300"
        >
          EDIT
        </button>
        <button
          @click="$emit('delete', config.name)"
          class="relative px-4 py-2 text-sm font-mono rounded bg-red-500/10 text-red-400 border border-red-500/30 hover:bg-red-500/20 hover:border-red-500/60 hover:shadow-[0_0_20px_rgba(239,68,68,0.2)] transition-all duration-300"
        >
          DELETE
        </button>
        <OpenTerminalButton
          :config-name="config.name"
          @select-workspace="$emit('openTerminal', config.name)"
          @not-registered="$emit('not-registered')"
        />
      </div>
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