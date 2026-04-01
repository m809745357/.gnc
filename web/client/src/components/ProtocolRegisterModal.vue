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
          <div v-if="visible" class="relative bg-[#0d1525]/95 backdrop-blur-xl rounded-lg border border-[#00f0ff]/30 max-w-2xl w-full mx-4 shadow-2xl overflow-hidden">
            <!-- 顶部装饰线 -->
            <div class="h-[2px] bg-gradient-to-r from-transparent via-[#00f0ff] to-transparent"></div>

            <div class="p-8">
              <div class="flex items-center gap-3 mb-6">
                <div class="w-10 h-10 flex items-center justify-center bg-[#ff6b00]/10 border border-[#ff6b00]/30 rounded-lg">
                  <span class="text-[#ff6b00] text-xl">⚠</span>
                </div>
                <h3 class="text-xl font-semibold text-white font-mono tracking-wide">PROTOCOL_REGISTRATION_REQUIRED</h3>
              </div>

              <p class="text-gray-400 mb-6 text-sm leading-relaxed">
                The "Open in Terminal" feature requires registering a custom protocol handler.
              </p>

              <div class="relative bg-[#0a0e27] border border-[#00f0ff]/20 rounded-lg p-4 mb-6">
                <div class="absolute bottom-0 left-0 right-0 h-[1px] bg-gradient-to-r from-[#00f0ff]/30 via-transparent to-transparent"></div>
                <p class="text-xs text-[#00f0ff]/60 font-mono mb-2">RUN_IN_TERMINAL_AS_ADMINISTRATOR:</p>
                <p class="text-sm font-mono text-[#00f0ff]">gnc register</p>
              </div>

              <div class="flex justify-end gap-3">
                <button
                  @click="handleCancel"
                  class="relative px-6 py-2.5 text-sm font-mono rounded bg-white/5 text-gray-300 border border-gray-600/30 hover:bg-white/10 hover:border-gray-400/50 transition-all duration-300"
                >
                  <span class="relative z-10">CANCEL</span>
                </button>
                <button
                  @click="handleRegister"
                  class="relative px-6 py-2.5 text-sm font-mono rounded bg-[#00f0ff]/10 text-[#00f0ff] border border-[#00f0ff]/30 hover:bg-[#00f0ff]/20 hover:border-[#00f0ff]/60 hover:shadow-[0_0_20px_rgba(0,240,255,0.3)] transition-all duration-300 overflow-hidden"
                >
                  <span class="relative z-10">I_HAVE_REGISTERED</span>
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
  visible: { type: Boolean, default: false }
});

const emit = defineEmits(['register', 'cancel']);

function handleRegister() {
  emit('register');
}

function handleCancel() {
  emit('cancel');
}
</script>