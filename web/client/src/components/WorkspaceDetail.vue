<template>
  <div class="relative">
    <!-- 页面头部 -->
    <header class="relative z-10 mb-8">
      <div class="max-w-7xl mx-auto px-6">
        <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
          <!-- 标题区域 -->
          <div class="flex items-center gap-4">
            <button
              @click="goBack"
              class="relative w-10 h-10 flex items-center justify-center bg-[#0d1525] border border-[#00f0ff]/30 rounded-lg hover:border-[#00f0ff]/60 transition-colors group"
            >
              <span class="text-gray-400 group-hover:text-[#00f0ff] transition-colors">←</span>
            </button>
            <div class="relative">
              <div class="absolute -inset-2 bg-[#00f0ff]/20 rounded-lg blur-md"></div>
              <div class="relative w-12 h-12 flex items-center justify-center bg-[#0d1525] border border-[#00f0ff]/40 rounded-lg">
                <span class="text-[#00f0ff] text-2xl">{{ isNew ? '➕' : '✏️' }}</span>
              </div>
            </div>
            <div>
              <h1 class="text-3xl font-bold text-white font-mono tracking-tight">
                {{ isNew ? 'NEW_WORKSPACE' : 'EDIT_WORKSPACE' }}
              </h1>
              <div class="flex items-center gap-2 mt-1">
                <span class="w-1.5 h-1.5 bg-[#00f0ff] animate-pulse"></span>
                <span class="text-xs text-[#00f0ff]/60 font-mono">GNC WORKSPACE SYSTEM</span>
              </div>
            </div>
          </div>

          <!-- 操作按钮 -->
          <div class="flex items-center gap-3">
            <button
              @click="goBack"
              class="relative px-5 py-2.5 text-sm font-mono rounded bg-white/5 text-gray-300 border border-gray-600/30 hover:bg-white/10 hover:border-gray-400/50 transition-all duration-300"
            >
              <span class="relative z-10">CANCEL</span>
            </button>
            <button
              @click="handleSave"
              :disabled="!isValid || saving"
              class="relative px-5 py-2.5 text-sm font-mono rounded bg-[#00f0ff]/10 text-[#00f0ff] border border-[#00f0ff]/30 hover:bg-[#00f0ff]/20 hover:border-[#00f0ff]/60 hover:shadow-[0_0_20px_rgba(0,240,255,0.3)] transition-all duration-300 overflow-hidden group disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:shadow-none"
            >
              <span class="relative z-10">{{ saving ? 'SAVING...' : 'SAVE' }}</span>
            </button>
          </div>
        </div>
      </div>
    </header>

    <!-- 主内容区 -->
    <main class="relative z-10 max-w-7xl mx-auto px-6">
      <div v-if="loading" class="flex flex-col items-center justify-center py-20">
        <div class="relative">
          <div class="w-16 h-16 border-4 border-[#00f0ff]/20 rounded-full animate-spin"></div>
          <div class="absolute top-0 left-0 w-16 h-16 border-4 border-[#00f0ff] rounded-full animate-spin border-t-transparent"></div>
        </div>
        <p class="mt-6 text-[#00f0ff]/60 font-mono text-sm">LOADING WORKSPACE...</p>
      </div>

      <div v-else class="max-w-2xl mx-auto">
        <!-- 表单卡片 -->
        <div class="relative bg-[#0d1525]/80 backdrop-blur-sm rounded-lg border border-[#00f0ff]/20 overflow-hidden">
          <!-- 扫描线效果 -->
          <div class="absolute inset-0 opacity-5 pointer-events-none" style="background: repeating-linear-gradient(0deg, transparent, transparent 1px, rgba(0,240,255,0.1) 1px, rgba(0,240,255,0.1) 2px); background-size: 100% 4px;"></div>
          <!-- 左边框装饰 -->
          <div class="absolute left-0 top-0 bottom-0 w-[1px] bg-gradient-to-b from-transparent via-[#00f0ff]/40 to-transparent"></div>

          <div class="relative p-8 space-y-6">
            <!-- 工作区名称 -->
            <div>
              <label class="block text-sm font-mono mb-3 text-[#00f0ff]/80 flex items-center gap-2">
                <span class="text-[#00f0ff]">&gt;</span>
                WORKSPACE_NAME
                <span class="text-red-500">*</span>
              </label>
              <div class="relative">
                <input
                  v-model="form.name"
                  type="text"
                  placeholder="Enter workspace name"
                  class="w-full px-4 py-3 bg-[#0a0e27] border border-[#00f0ff]/20 rounded-lg focus:border-[#00f0ff] focus:outline-none text-white font-mono placeholder-gray-600 transition-colors"
                  :class="{ 'border-red-500/50': errors.name }"
                />
                <div class="absolute bottom-0 left-0 right-0 h-[1px] bg-gradient-to-r from-[#00f0ff]/30 via-transparent to-transparent"></div>
              </div>
              <p v-if="errors.name" class="text-red-400 text-sm mt-2 font-mono flex items-center gap-2">
                <span>⚠</span>
                {{ errors.name }}
              </p>
            </div>

            <!-- 工作区路径 -->
            <div>
              <label class="block text-sm font-mono mb-3 text-[#00f0ff]/80 flex items-center gap-2">
                <span class="text-[#00f0ff]">&gt;</span>
                WORKSPACE_PATH
                <span class="text-red-500">*</span>
              </label>
              <div class="relative">
                <input
                  v-model="form.path"
                  type="text"
                  placeholder="C:/Users/Administrator/projects/backend"
                  class="w-full px-4 py-3 bg-[#0a0e27] border border-[#00f0ff]/20 rounded-lg focus:border-[#00f0ff] focus:outline-none text-white font-mono text-sm placeholder-gray-600 transition-colors"
                  :class="{ 'border-red-500/50': errors.path }"
                />
                <div class="absolute bottom-0 left-0 right-0 h-[1px] bg-gradient-to-r from-[#00f0ff]/30 via-transparent to-transparent"></div>
              </div>
              <p class="text-xs text-gray-500 mt-2 font-mono flex items-center gap-2">
                <span class="text-[#00f0ff]/60">&gt;</span>
                Must be an absolute path, path must exist
              </p>
              <p v-if="errors.path" class="text-red-400 text-sm mt-2 font-mono flex items-center gap-2">
                <span>⚠</span>
                {{ errors.path }}
              </p>
            </div>

            <!-- Shell 类型 -->
            <div>
              <label class="block text-sm font-mono mb-3 text-[#00f0ff]/80 flex items-center gap-2">
                <span class="text-[#00f0ff]">&gt;</span>
                SHELL_TYPE
              </label>
              <div class="relative">
                <select
                  v-model="form.shell"
                  class="w-full px-4 py-3 bg-[#0a0e27] border border-[#00f0ff]/20 rounded-lg focus:border-[#00f0ff] focus:outline-none text-white font-mono transition-colors appearance-none cursor-pointer"
                >
                  <option value="powershell">PowerShell (Recommended)</option>
                  <option value="powershell-legacy">PowerShell 5.1</option>
                  <option value="git-bash">Git Bash</option>
                  <option value="cmd">Command Prompt (CMD)</option>
                </select>
                <div class="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-[#00f0ff]/60">▼</div>
                <div class="absolute bottom-0 left-0 right-0 h-[1px] bg-gradient-to-r from-[#00f0ff]/30 via-transparent to-transparent"></div>
              </div>
              <p v-if="errors.shell" class="text-red-400 text-sm mt-2 font-mono flex items-center gap-2">
                <span>⚠</span>
                {{ errors.shell }}
              </p>
            </div>

            <!-- 描述 -->
            <div>
              <label class="block text-sm font-mono mb-3 text-[#00f0ff]/80 flex items-center gap-2">
                <span class="text-[#00f0ff]">&gt;</span>
                DESCRIPTION
                <span class="text-gray-500">(OPTIONAL)</span>
              </label>
              <div class="relative">
                <textarea
                  v-model="form.description"
                  rows="3"
                  placeholder="Enter workspace description"
                  class="w-full px-4 py-3 bg-[#0a0e27] border border-[#00f0ff]/20 rounded-lg focus:border-[#00f0ff] focus:outline-none text-white placeholder-gray-600 resize-none transition-colors"
                ></textarea>
                <div class="absolute bottom-0 left-0 right-0 h-[1px] bg-gradient-to-r from-[#00f0ff]/30 via-transparent to-transparent"></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { getWorkspace, createWorkspace, updateWorkspace } from '@/api/workspace';
import { useToast } from '@/composables/useToast';

const router = useRouter();
const route = useRoute();
const toast = useToast();

const form = ref({
  name: '',
  path: '',
  shell: 'powershell',
  description: ''
});

const loading = ref(true);
const saving = ref(false);
const errors = ref({});

const isNew = computed(() => route.name === 'workspace-new' || !route.params.id);
const workspaceId = computed(() => route.params.id);

const isValid = computed(() => {
  return form.value.name.trim() && form.value.path.trim();
});

async function loadWorkspace() {
  if (isNew.value) {
    loading.value = false;
    return;
  }

  try {
    const workspace = await getWorkspace(workspaceId.value);
    form.value = {
      name: workspace.name,
      path: workspace.path,
      shell: workspace.shell,
      description: workspace.description
    };
  } catch (e) {
    toast.error(e.message);
    goBack();
  } finally {
    loading.value = false;
  }
}

function validate() {
  errors.value = {};

  if (!form.value.name.trim()) {
    errors.value.name = 'Workspace name is required';
  }

  if (!form.value.path.trim()) {
    errors.value.path = 'Workspace path is required';
  }

  // 验证路径格式
  const path = form.value.path.trim();
  const isAbsolutePath = /^[a-zA-Z]:[\\\/]/.test(path) || path.startsWith('/');
  const hasTraversal = path.includes('..');

  if (path && !isAbsolutePath) {
    errors.value.path = 'Path must be absolute';
  } else if (path && hasTraversal) {
    errors.value.path = 'Path cannot contain ..';
  }

  return Object.keys(errors.value).length === 0;
}

async function handleSave() {
  if (!validate()) {
    toast.error('Please check form inputs');
    return;
  }

  try {
    saving.value = true;

    const data = {
      name: form.value.name.trim(),
      path: form.value.path.trim(),
      shell: form.value.shell,
      description: form.value.description.trim()
    };

    if (isNew.value) {
      await createWorkspace(data);
      toast.success('Workspace created successfully');
    } else {
      await updateWorkspace(workspaceId.value, data);
      toast.success('Workspace updated successfully');
    }

    goBack();
  } catch (e) {
    toast.error(e.message);
  } finally {
    saving.value = false;
  }
}

function goBack() {
  router.push({ name: 'workspace-list' });
}

onMounted(() => {
  loadWorkspace();
});
</script>