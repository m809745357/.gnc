<!-- web/client/src/components/ProtocolRegisterModal.vue -->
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
        <div class="absolute inset-0 bg-black/60" @click="handleCancel"></div>

        <Transition
          enter-active-class="transition ease-out duration-200"
          enter-from-class="opacity-0 scale-95"
          enter-to-class="opacity-100 scale-100"
          leave-active-class="transition ease-in duration-150"
          leave-from-class="opacity-100 scale-100"
          leave-to-class="opacity-0 scale-95"
        >
          <div v-if="visible" class="relative bg-white dark:bg-gray-800 rounded-lg p-6 max-w-md w-full mx-4 shadow-2xl">
            <div class="text-center mb-6">
              <div class="text-5xl mb-3">⚠️</div>
              <h3 class="text-xl font-semibold mb-2 text-gray-900 dark:text-white">首次使用需要注册协议</h3>
              <p class="text-gray-600 dark:text-gray-300 text-sm">
                "在终端中打开"功能需要注册自定义协议。
              </p>
            </div>

            <div class="bg-gray-100 dark:bg-gray-700 rounded-lg p-4 mb-6 text-sm font-mono text-gray-700 dark:text-gray-300">
              <p class="mb-2">请在终端中运行：</p>
              <p class="text-blue-600 dark:text-blue-400">gnc register</p>
            </div>

            <div class="flex justify-end gap-3">
              <button
                @click="handleCancel"
                class="px-4 py-2 rounded-lg bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-800 dark:text-white transition-colors"
              >
                取消
              </button>
              <button
                @click="handleRegister"
                class="px-4 py-2 rounded-lg bg-blue-500 hover:bg-blue-600 text-white transition-colors"
              >
                我已注册
              </button>
            </div>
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