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
        <div class="absolute inset-0 bg-black/80 backdrop-blur-sm" @click="handleCancel"></div>

        <Transition
          enter-active-class="transition ease-out duration-200"
          enter-from-class="opacity-0 scale-95"
          enter-to-class="opacity-100 scale-100"
          leave-active-class="transition ease-in duration-150"
          leave-from-class="opacity-100 scale-100"
          leave-to-class="opacity-0 scale-95"
        >
          <div v-if="visible" class="relative bg-[#0d1525]/90 backdrop-blur-xl rounded-lg border border-[#00f0ff]/30 max-w-md w-full mx-4 shadow-2xl overflow-hidden">
            <!-- 顶部装饰线 -->
            <div class="h-[2px] bg-gradient-to-r from-transparent via-[#00f0ff] to-transparent"></div>

            <div class="p-8">
              <!-- 警告图标 -->
              <div class="relative mb-6">
                <div class="absolute -inset-3 bg-red-500/10 rounded-full blur-md"></div>
                <div class="relative w-16 h-16 flex items-center justify-center mx-auto bg-red-500/10 border border-red-500/30 rounded-full">
                  <span class="text-3xl text-red-500">⚠</span>
                </div>
              </div>

              <h3 class="text-xl font-semibold mb-3 text-white text-center font-mono tracking-wide">
                {{ title }}
              </h3>
              <p class="text-gray-400 mb-8 text-center leading-relaxed">
                {{ message }}
              </p>

              <div class="flex justify-center gap-3">
                <button
                  @click="handleCancel"
                  class="relative px-6 py-2.5 text-sm font-mono rounded bg-white/5 text-gray-300 border border-gray-600/30 hover:bg-white/10 hover:border-gray-400/50 transition-all duration-300"
                >
                  <span class="relative z-10">CANCEL</span>
                </button>
                <button
                  @click="handleConfirm"
                  class="relative px-6 py-2.5 text-sm font-mono rounded bg-red-500/10 text-red-400 border border-red-500/30 hover:bg-red-500/20 hover:border-red-500/60 hover:shadow-[0_0_20px_rgba(239,68,68,0.2)] transition-all duration-300 overflow-hidden"
                >
                  <span class="relative z-10">{{ confirmText || 'CONFIRM_DELETE' }}</span>
                </button>
              </div>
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
const props = defineProps({
  visible: { type: Boolean, default: false },
  title: { type: String, default: 'CONFIRM_ACTION' },
  message: { type: String, default: 'Are you sure you want to perform this action?' },
  confirmText: { type: String, default: 'CONFIRM_DELETE' }
});

const emit = defineEmits(['confirm', 'cancel']);

function handleConfirm() {
  emit('confirm');
}

function handleCancel() {
  emit('cancel');
}
</script>