<!-- web/client/src/components/WorkspaceDetail.vue -->
<template>
  <div class="min-h-screen bg-gray-50 dark:bg-gray-900">
    <header class="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-6 py-4">
      <div class="flex justify-between items-center max-w-6xl mx-auto">
        <div class="flex items-center gap-4">
          <button
            @click="goBack"
            class="text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white transition-colors"
          >
            ← 返回
          </button>
          <h1 class="text-2xl font-bold text-gray-900 dark:text-white">
            {{ isNew ? '创建工作区' : '编辑工作区' }}
          </h1>
        </div>
        <div class="flex gap-3">
          <button
            @click="goBack"
            class="px-4 py-2 rounded-lg bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-800 dark:text-white transition-colors"
          >
            取消
          </button>
          <button
            @click="handleSave"
            :disabled="!isValid || saving"
            class="px-4 py-2 rounded-lg bg-blue-500 hover:bg-blue-600 text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {{ saving ? '保存中...' : '保存' }}
          </button>
        </div>
      </div>
    </header>

    <main class="p-6 max-w-6xl mx-auto">
      <div v-if="loading" class="text-center py-12 text-gray-500">
        加载中...
      </div>

      <div v-else class="space-y-6 max-w-2xl">
        <div>
          <label class="block text-sm font-medium mb-2 text-gray-700 dark:text-gray-300">工作区名称 *</label>
          <input
            v-model="form.name"
            type="text"
            placeholder="输入工作区名称"
            class="w-full px-4 py-2 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg focus:border-blue-500 focus:outline-none text-gray-900 dark:text-white"
            :class="{ 'border-red-500': errors.name }"
          />
          <p v-if="errors.name" class="text-red-500 text-sm mt-1">{{ errors.name }}</p>
        </div>

        <div>
          <label class="block text-sm font-medium mb-2 text-gray-700 dark:text-gray-300">工作区路径 *</label>
          <input
            v-model="form.path"
            type="text"
            placeholder="例如: C:/Users/Administrator/projects/backend"
            class="w-full px-4 py-2 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg focus:border-blue-500 focus:outline-none text-gray-900 dark:text-white font-mono text-sm"
            :class="{ 'border-red-500': errors.path }"
          />
          <p class="text-xs text-gray-500 dark:text-gray-400 mt-1">必须是绝对路径，路径必须存在</p>
          <p v-if="errors.path" class="text-red-500 text-sm mt-1">{{ errors.path }}</p>
        </div>

        <div>
          <label class="block text-sm font-medium mb-2 text-gray-700 dark:text-gray-300">Shell 类型</label>
          <select
            v-model="form.shell"
            class="w-full px-4 py-2 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg focus:border-blue-500 focus:outline-none text-gray-900 dark:text-white"
          >
            <option value="powershell">PowerShell (推荐)</option>
            <option value="powershell-legacy">PowerShell 5.1</option>
            <option value="git-bash">Git Bash</option>
            <option value="cmd">命令提示符 (CMD)</option>
          </select>
          <p v-if="errors.shell" class="text-red-500 text-sm mt-1">{{ errors.shell }}</p>
        </div>

        <div>
          <label class="block text-sm font-medium mb-2 text-gray-700 dark:text-gray-300">描述（可选）</label>
          <textarea
            v-model="form.description"
            rows="3"
            placeholder="输入工作区描述"
            class="w-full px-4 py-2 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg focus:border-blue-500 focus:outline-none text-gray-900 dark:text-white resize-none"
          ></textarea>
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
    errors.value.name = '工作区名称不能为空';
  }

  if (!form.value.path.trim()) {
    errors.value.path = '工作区路径不能为空';
  }

  // 验证路径格式
  const path = form.value.path.trim();
  const isAbsolutePath = /^[a-zA-Z]:[\\\/]/.test(path) || path.startsWith('/');
  const hasTraversal = path.includes('..');

  if (path && !isAbsolutePath) {
    errors.value.path = '路径必须是绝对路径';
  } else if (path && hasTraversal) {
    errors.value.path = '路径不能包含 ..';
  }

  return Object.keys(errors.value).length === 0;
}

async function handleSave() {
  if (!validate()) {
    toast.error('请检查表单填写是否正确');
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
      toast.success('工作区创建成功');
    } else {
      await updateWorkspace(workspaceId.value, data);
      toast.success('工作区更新成功');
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