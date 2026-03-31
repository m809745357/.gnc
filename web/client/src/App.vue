<template>
  <div id="app" class="min-h-screen bg-gray-50">
    <header class="bg-white shadow-sm">
      <div class="max-w-7xl mx-auto px-4 py-4 flex justify-between items-center">
        <h1 class="text-2xl font-bold text-gray-900">GNC 配置管理</h1>
        <button
          @click="showCreateModal = true"
          class="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg"
        >
          新建配置
        </button>
      </div>
    </header>

    <main class="max-w-7xl mx-auto px-4 py-8">
      <ConfigList @edit="handleEdit" @delete="handleDelete" />
    </main>

    <CreateConfigModal
      v-if="showCreateModal"
      @close="showCreateModal = false"
      @created="handleCreated"
    />

    <EditConfigModal
      v-if="showEditModal"
      :config-name="editingConfigName"
      @close="showEditModal = false"
      @updated="handleUpdated"
    />
  </div>
</template>

<script setup>
import { ref } from 'vue';
import ConfigList from './components/ConfigList.vue';
import CreateConfigModal from './components/CreateConfigModal.vue';
import EditConfigModal from './components/EditConfigModal.vue';

const showCreateModal = ref(false);
const showEditModal = ref(false);
const editingConfigName = ref('');

const handleEdit = (name) => {
  editingConfigName.value = name;
  showEditModal.value = true;
};

const handleDelete = (name) => {
  if (confirm(`确定要删除配置 "${name}" 吗？`)) {
    deleteConfig(name);
  }
};

const handleCreated = () => {
  showCreateModal.value = false;
  // ConfigList 会自动刷新
};

const handleUpdated = () => {
  showEditModal.value = false;
  // ConfigList 会自动刷新
};

async function deleteConfig(name) {
  try {
    const res = await fetch(`/api/configs/${name}`, { method: 'DELETE' });
    if (res.status === 204) {
      window.location.reload();
    } else {
      const data = await res.json();
      alert(data.error || '删除失败');
    }
  } catch (err) {
    alert('删除失败: ' + err.message);
  }
}
</script>