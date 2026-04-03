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
        <div class="absolute inset-0 bg-black/80 backdrop-blur-sm" @click="$emit('close')"></div>

        <Transition
          enter-active-class="transition ease-out duration-200"
          enter-from-class="opacity-0 scale-95"
          enter-to-class="opacity-100 scale-100"
          leave-active-class="transition ease-in duration-150"
          leave-from-class="opacity-100 scale-100"
          leave-to-class="opacity-0 scale-95"
        >
          <div v-if="visible" class="relative bg-[#0d1525]/95 backdrop-blur-xl rounded-lg border border-[#00f0ff]/30 w-full max-w-3xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
            <!-- 顶部装饰线 -->
            <div class="h-[2px] bg-gradient-to-r from-transparent via-[#00f0ff] to-transparent"></div>

            <!-- 头部 -->
            <div class="px-8 py-6 border-b border-[#00f0ff]/10 flex justify-between items-center">
              <div class="flex items-center gap-3">
                <div class="w-10 h-10 flex items-center justify-center bg-[#00f0ff]/10 border border-[#00f0ff]/30 rounded-lg">
                  <span class="text-[#00f0ff] text-xl">✏️</span>
                </div>
                <h2 class="text-xl font-semibold text-white font-mono tracking-wide">EDIT_CONFIG: {{ configName }}</h2>
              </div>
              <button @click="$emit('close')" class="text-gray-400 hover:text-[#00f0ff] transition-colors p-2">
                ✕
              </button>
            </div>

            <!-- 内容 -->
            <div class="p-8 flex-1 overflow-auto relative">
              <div v-if="loading" class="absolute inset-0 flex items-center justify-center bg-[#0d1525]/90 z-10">
                <div class="relative">
                  <div class="w-12 h-12 border-4 border-[#00f0ff]/20 rounded-full animate-spin"></div>
                  <div class="absolute top-0 left-0 w-12 h-12 border-4 border-[#00f0ff] rounded-full animate-spin border-t-transparent"></div>
                </div>
              </div>

              <div v-else-if="error" class="flex flex-col items-center justify-center py-12">
                <div class="text-6xl mb-4">⚠</div>
                <p class="text-red-400 font-mono">{{ error }}</p>
              </div>

              <div v-else class="space-y-5">
                <!-- 显示名称 -->
                <div>
                  <label class="block text-sm font-mono mb-2 text-[#00f0ff]/80 flex items-center gap-2">
                    <span class="text-[#00f0ff]">&gt;</span>
                    DISPLAY_NAME
                  </label>
                  <input
                    v-model="form.displayName"
                    type="text"
                    placeholder="My AI Provider"
                    class="w-full px-4 py-2.5 bg-[#0a0e27] border border-[#00f0ff]/20 rounded-lg focus:border-[#00f0ff] focus:outline-none text-white font-mono placeholder-gray-600 transition-colors"
                  />
                </div>

                <!-- 网站地址 -->
                <div>
                  <label class="block text-sm font-mono mb-2 text-[#00f0ff]/80 flex items-center gap-2">
                    <span class="text-[#00f0ff]">&gt;</span>
                    WEBSITE_(OPTIONAL)
                  </label>
                  <input
                    v-model="form.website"
                    type="url"
                    placeholder="https://example.com"
                    class="w-full px-4 py-2.5 bg-[#0a0e27] border border-[#00f0ff]/20 rounded-lg focus:border-[#00f0ff] focus:outline-none text-white font-mono placeholder-gray-600 transition-colors"
                  />
                </div>

                <!-- API Token -->
                <div>
                  <label class="block text-sm font-mono mb-2 text-[#00f0ff]/80 flex items-center gap-2">
                    <span class="text-[#00f0ff]">&gt;</span>
                    AUTH_TOKEN
                  </label>
                  <div class="relative">
                    <input
                      v-model="form.authToken"
                      :type="showToken ? 'text' : 'password'"
                      placeholder="sk-xxx or your-api-token"
                      class="w-full px-4 py-2.5 pr-20 bg-[#0a0e27] border border-[#00f0ff]/20 rounded-lg focus:border-[#00f0ff] focus:outline-none text-white font-mono placeholder-gray-600 transition-colors"
                    />
                    <button
                      @click="showToken = !showToken"
                      class="absolute right-2 top-1/2 -translate-y-1/2 px-3 py-1 text-xs font-mono text-[#00f0ff] bg-[#00f0ff]/10 rounded hover:bg-[#00f0ff]/20 transition-colors"
                    >
                      {{ showToken ? 'HIDE' : 'SHOW' }}
                    </button>
                  </div>
                </div>

                <!-- API Base URL -->
                <div>
                  <label class="block text-sm font-mono mb-2 text-[#00f0ff]/80 flex items-center gap-2">
                    <span class="text-[#00f0ff]">&gt;</span>
                    BASE_URL
                  </label>
                  <input
                    v-model="form.baseUrl"
                    type="url"
                    placeholder="https://api.example.com/v1"
                    class="w-full px-4 py-2.5 bg-[#0a0e27] border border-[#00f0ff]/20 rounded-lg focus:border-[#00f0ff] focus:outline-none text-white font-mono placeholder-gray-600 transition-colors"
                  />
                </div>

                <!-- 模型配置 -->
                <div class="space-y-4 pt-4 border-t border-[#00f0ff]/10">
                  <h3 class="text-sm font-mono text-[#00f0ff] flex items-center gap-2">
                    <span class="text-[#00f0ff]">&gt;</span>
                    MODELS_CONFIGURATION
                  </h3>

                  <div class="grid grid-cols-2 gap-4">
                    <div>
                      <label class="block text-xs font-mono mb-1.5 text-gray-400">DEFAULT_MODEL</label>
                      <input
                        v-model="form.models.default"
                        type="text"
                        placeholder="claude-sonnet-4-20250514"
                        class="w-full px-3 py-2 bg-[#0a0e27] border border-[#00f0ff]/20 rounded-lg focus:border-[#00f0ff] focus:outline-none text-white font-mono text-sm placeholder-gray-600 transition-colors"
                      />
                    </div>

                    <div>
                      <label class="block text-xs font-mono mb-1.5 text-gray-400">HAIKU_MODEL_(OPTIONAL)</label>
                      <input
                        v-model="form.models.haiku"
                        type="text"
                        placeholder="claude-haiku-4-..."
                        class="w-full px-3 py-2 bg-[#0a0e27] border border-[#00f0ff]/20 rounded-lg focus:border-[#00f0ff] focus:outline-none text-white font-mono text-sm placeholder-gray-600 transition-colors"
                      />
                    </div>

                    <div>
                      <label class="block text-xs font-mono mb-1.5 text-gray-400">SONNET_MODEL_(OPTIONAL)</label>
                      <input
                        v-model="form.models.sonnet"
                        type="text"
                        placeholder="claude-sonnet-4-..."
                        class="w-full px-3 py-2 bg-[#0a0e27] border border-[#00f0ff]/20 rounded-lg focus:border-[#00f0ff] focus:outline-none text-white font-mono text-sm placeholder-gray-600 transition-colors"
                      />
                    </div>

                    <div>
                      <label class="block text-xs font-mono mb-1.5 text-gray-400">OPUS_MODEL_(OPTIONAL)</label>
                      <input
                        v-model="form.models.opus"
                        type="text"
                        placeholder="claude-opus-4-..."
                        class="w-full px-3 py-2 bg-[#0a0e27] border border-[#00f0ff]/20 rounded-lg focus:border-[#00f0ff] focus:outline-none text-white font-mono text-sm placeholder-gray-600 transition-colors"
                      />
                    </div>

                    <div class="col-span-2">
                      <label class="block text-xs font-mono mb-1.5 text-gray-400">REASONING_MODEL_(OPTIONAL)</label>
                      <input
                        v-model="form.models.reasoning"
                        type="text"
                        placeholder="claude-4-..."
                        class="w-full px-3 py-2 bg-[#0a0e27] border border-[#00f0ff]/20 rounded-lg focus:border-[#00f0ff] focus:outline-none text-white font-mono text-sm placeholder-gray-600 transition-colors"
                      />
                    </div>
                  </div>
                </div>

                <!-- 错误消息 -->
                <div v-if="errorMsg" class="flex items-center gap-2 p-4 bg-red-500/10 border border-red-500/30 rounded-lg">
                  <span class="text-red-500">✕</span>
                  <span class="text-red-400 font-mono text-sm">{{ errorMsg }}</span>
                </div>
              </div>
            </div>

            <!-- 底部 -->
            <div class="px-8 py-6 border-t border-[#00f0ff]/10 flex justify-end gap-3">
              <button
                @click="$emit('close')"
                class="relative px-6 py-2.5 text-sm font-mono rounded bg-white/5 text-gray-300 border border-gray-600/30 hover:bg-white/10 hover:border-gray-400/50 transition-all duration-300"
              >
                <span class="relative z-10">CANCEL</span>
              </button>
              <button
                @click="saveConfig"
                :disabled="saving"
                class="relative px-6 py-2.5 text-sm font-mono rounded bg-[#00f0ff]/10 text-[#00f0ff] border border-[#00f0ff]/30 hover:bg-[#00f0ff]/20 hover:border-[#00f0ff]/60 hover:shadow-[0_0_20px_rgba(0,240,255,0.3)] transition-all duration-300 overflow-hidden disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:shadow-none"
              >
                <span class="relative z-10">{{ saving ? 'SAVING...' : 'SAVE' }}</span>
              </button>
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
import { ref, watch } from 'vue';

const props = defineProps(['visible', 'configName']);
const emit = defineEmits(['close', 'updated']);

const loading = ref(true);
const saving = ref(false);
const error = ref('');
const errorMsg = ref('');
const showToken = ref(false);

const form = ref({
  displayName: '',
  website: '',
  authToken: '',
  baseUrl: '',
  models: {
    default: '',
    haiku: '',
    sonnet: '',
    opus: '',
    reasoning: ''
  }
});

async function loadConfig() {
  try {
    loading.value = true;
    error.value = '';

    const res = await fetch(`/api/configs/${props.configName}`);
    if (!res.ok) {
      const data = await res.json();
      throw new Error(data.error || 'GET_CONFIG_FAILED');
    }
    const config = await res.json();

    // 填充表单
    form.value = {
      displayName: config.displayName || '',
      website: config.website || '',
      authToken: config.authToken || '',
      baseUrl: config.baseUrl || '',
      models: {
        default: config.models?.default || '',
        haiku: config.models?.haiku || '',
        sonnet: config.models?.sonnet || '',
        opus: config.models?.opus || '',
        reasoning: config.models?.reasoning || ''
      }
    };
  } catch (err) {
    error.value = err.message;
  } finally {
    loading.value = false;
  }
}

// 监听 visible 变化
watch(() => props.visible, async (isVisible) => {
  if (isVisible && props.configName) {
    await loadConfig();
  }
});

async function saveConfig() {
  errorMsg.value = '';

  // 验证必填字段
  if (!form.value.authToken.trim()) {
    errorMsg.value = 'AUTH_TOKEN_REQUIRED';
    return;
  }
  if (!form.value.baseUrl.trim()) {
    errorMsg.value = 'BASE_URL_REQUIRED';
    return;
  }
  if (!form.value.models.default.trim()) {
    errorMsg.value = 'DEFAULT_MODEL_REQUIRED';
    return;
  }

  try {
    saving.value = true;

    const content = {
      displayName: form.value.displayName || props.configName,
      website: form.value.website || null,
      authToken: form.value.authToken,
      baseUrl: form.value.baseUrl,
      models: {
        default: form.value.models.default,
        haiku: form.value.models.haiku || null,
        sonnet: form.value.models.sonnet || null,
        opus: form.value.models.opus || null,
        reasoning: form.value.models.reasoning || null
      }
    };

    const res = await fetch(`/api/configs/${props.configName}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(content)
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'SAVE_FAILED');
    }

    emit('updated');
  } catch (err) {
    errorMsg.value = err.message;
  } finally {
    saving.value = false;
  }
}
</script>
