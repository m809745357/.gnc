<template>
  <div class="relative min-h-screen">
    <PageHeader title="PROMPT_TEMPLATES" subtitle="TEMPLATE MANAGER" icon="◈">
      <template #actions>
        <div class="flex items-center gap-3">
          <div class="relative">
            <input
              v-model="searchQuery"
              type="text"
              placeholder="Search templates..."
              class="w-48 bg-[#0d1525]/80 border border-gray-500/20 rounded-lg px-3 py-1.5 text-xs font-mono text-white placeholder-gray-500 focus:border-cyan-500/50 focus:outline-none focus:ring-1 focus:ring-cyan-500/20 transition-all"
              @input="handleSearch"
            />
            <button
              v-if="searchQuery"
              @click="searchQuery = ''; handleSearch()"
              class="absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 flex items-center justify-center bg-gray-500/20 hover:bg-red-500/20 rounded text-gray-500 hover:text-red-400 transition-colors text-xs"
            >
              ✕
            </button>
          </div>
          <Button variant="primary" @click="openCreateModal">
            + New Template
          </Button>
        </div>
      </template>
    </PageHeader>

    <main class="relative z-10 max-w-7xl mx-auto px-6 py-6">
      <div class="flex gap-6">
        <!-- Sidebar: Categories -->
        <aside class="w-48 shrink-0 space-y-4">
          <div class="space-y-1">
            <button
              v-for="cat in sidebarCategories"
              :key="cat.key"
              @click="selectedCategory = cat.key"
              :class="[
                'w-full text-left px-3 py-2 rounded text-xs font-mono transition-all',
                selectedCategory === cat.key
                  ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/30'
                  : 'text-gray-400 hover:bg-white/5 border border-transparent'
              ]"
            >
              {{ cat.label }}
              <span v-if="cat.count > 0" class="ml-1 text-gray-600">({{ cat.count }})</span>
            </button>
          </div>

          <!-- Favorites Filter -->
          <button
            @click="showFavorites = !showFavorites"
            :class="[
              'w-full text-left px-3 py-2 rounded text-xs font-mono transition-all',
              showFavorites
                ? 'bg-amber-500/10 text-amber-400 border border-amber-500/30'
                : 'text-gray-400 hover:bg-white/5 border border-transparent'
            ]"
          >
            ★ Favorites
          </button>
        </aside>

        <!-- Main Content -->
        <div class="flex-1 min-w-0">
          <!-- Loading State -->
          <div v-if="loading" class="flex justify-center py-20">
            <Spinner variant="dots" />
          </div>

          <!-- Empty State -->
          <EmptyState
            v-else-if="templates.length === 0"
            icon="◈"
            title="NO TEMPLATES YET"
            :description="searchQuery ? 'NO MATCHING TEMPLATES FOUND' : 'Create your first prompt template to get started'"
          >
            <template #action>
              <Button v-if="!searchQuery" variant="primary" @click="openCreateModal">
                Create Template
              </Button>
            </template>
          </EmptyState>

          <!-- Template Grid -->
          <div v-else class="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <TransitionGroup name="list">
              <PromptCard
                v-for="template in templates"
                :key="template.id"
                :template="template"
                @use="openUseModal"
                @edit="openEditModal"
                @delete="handleDelete"
                @toggle-favorite="handleToggleFavorite"
              />
            </TransitionGroup>
          </div>

          <!-- Pagination -->
          <div v-if="totalPages > 1" class="flex justify-center mt-6">
            <Pagination
              :current-page="currentPage"
              :total-pages="totalPages"
              @change="currentPage = $event"
            />
          </div>
        </div>
      </div>
    </main>

    <!-- Create/Edit Modal -->
    <Modal v-model="showFormModal" size="lg">
      <template #title>{{ editingTemplate ? 'Edit Template' : 'New Template' }}</template>
      <PromptForm
        v-model="formData"
        :is-edit="!!editingTemplate"
        :error-message="formError"
        @submit="handleFormSubmit"
        @cancel="closeFormModal"
      />
    </Modal>

    <!-- Use Template Modal -->
    <Modal v-model="showUseModal" size="lg">
      <template #title>Use Template: {{ usingTemplate?.name }}</template>
      <VariableFillForm
        :template="usingTemplate"
        @cancel="closeUseModal"
        @used="handleUsed"
      />
    </Modal>

    <!-- Delete Confirmation -->
    <ConfirmDialog
      v-model="showDeleteDialog"
      title="Confirm Deletion"
      :message="deleteConfirmMessage"
      confirm-text="Delete"
      variant="error"
      @confirm="confirmDelete"
    />
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue';
import PageHeader from '../components/base/PageHeader.vue';
import Button from '../components/base/Button.vue';
import Spinner from '../components/base/Spinner.vue';
import EmptyState from '../components/base/EmptyState.vue';
import Modal from '../components/base/Modal.vue';
import ConfirmDialog from '../components/base/ConfirmDialog.vue';
import PromptCard from '../components/business/PromptCard.vue';
import PromptForm from '../components/business/PromptForm.vue';
import VariableFillForm from '../components/business/VariableFillForm.vue';
import Pagination from '../components/base/Pagination.vue';
import {
  listTemplates,
  createTemplate,
  updateTemplate,
  deleteTemplate,
  toggleFavorite,
  getCategories
} from '../api/prompt.js';

// State
const loading = ref(false);
const templates = ref([]);
const categories = ref([]);
const searchQuery = ref('');
const selectedCategory = ref(null);
const showFavorites = ref(false);
const currentPage = ref(1);
const pageSize = 20;

// Modal state
const showFormModal = ref(false);
const showUseModal = ref(false);
const showDeleteDialog = ref(false);
const editingTemplate = ref(null);
const usingTemplate = ref(null);
const deletingTemplate = ref(null);
const formData = ref({});
const formError = ref('');

// Computed
const totalPages = computed(() => Math.ceil(templates.value.length / pageSize) || 1);

const defaultCategories = [
  { key: null, label: 'All' },
  { key: 'coding', label: 'Coding' },
  { key: 'review', label: 'Review' },
  { key: 'docs', label: 'Docs' },
  { key: 'testing', label: 'Testing' },
  { key: 'custom', label: 'Custom' }
];

const sidebarCategories = computed(() => {
  const catMap = new Map(categories.value.map(c => [c.category, c.count]));
  return defaultCategories.map(dc => ({
    ...dc,
    count: dc.key ? (catMap.get(dc.key) || 0) : 0
  }));
});

// Delete confirmation message
const deleteConfirmMessage = computed(() => {
  if (!deletingTemplate.value) return '';
  return `Delete template "${deletingTemplate.value.name}"? This action cannot be undone.`;
});

// Methods
let searchTimeout = null;
function handleSearch() {
  clearTimeout(searchTimeout);
  searchTimeout = setTimeout(() => {
    currentPage.value = 1;
    fetchData();
  }, 300);
}

async function fetchData() {
  loading.value = true;
  try {
    const params = {};
    if (searchQuery.value) params.search = searchQuery.value;
    if (selectedCategory.value) params.category = selectedCategory.value;
    if (showFavorites.value) params.favorite = '1';
    params.page = currentPage.value;
    params.pageSize = pageSize;

    const result = await listTemplates(params);
    templates.value = result.items;

    const cats = await getCategories();
    categories.value = cats;
  } catch (err) {
    console.error('Failed to fetch templates:', err);
  } finally {
    loading.value = false;
  }
}

function openCreateModal() {
  editingTemplate.value = null;
  formData.value = {
    name: '',
    description: '',
    category: 'custom',
    content: '',
    variables: [],
    tags: []
  };
  formError.value = '';
  showFormModal.value = true;
}

function openEditModal(template) {
  editingTemplate.value = template;
  formData.value = { ...template };
  formError.value = '';
  showFormModal.value = true;
}

function closeFormModal() {
  showFormModal.value = false;
  editingTemplate.value = null;
}

async function handleFormSubmit() {
  formError.value = '';
  try {
    if (editingTemplate.value) {
      await updateTemplate(editingTemplate.value.id, formData.value);
    } else {
      await createTemplate(formData.value);
    }
    closeFormModal();
    fetchData();
  } catch (err) {
    formError.value = err.message;
  }
}

function openUseModal(template) {
  usingTemplate.value = template;
  showUseModal.value = true;
}

function closeUseModal() {
  showUseModal.value = false;
  usingTemplate.value = null;
}

async function handleUsed() {
  closeUseModal();
  fetchData();
}

function handleDelete(template) {
  deletingTemplate.value = template;
  showDeleteDialog.value = true;
}

async function confirmDelete() {
  if (!deletingTemplate.value) return;
  try {
    await deleteTemplate(deletingTemplate.value.id);
    showDeleteDialog.value = false;
    deletingTemplate.value = null;
    fetchData();
  } catch (err) {
    console.error('Failed to delete:', err);
  }
}

async function handleToggleFavorite(template) {
  try {
    await toggleFavorite(template.id);
    fetchData();
  } catch (err) {
    console.error('Failed to toggle favorite:', err);
  }
}

watch([selectedCategory, showFavorites], () => {
  currentPage.value = 1;
  fetchData();
});

onMounted(() => {
  fetchData();
});
</script>

<style scoped>
/* List transition animations */
.list-enter-active {
  transition: all 0.3s ease;
}
.list-enter-from {
  opacity: 0;
  transform: translateY(10px);
}
.list-move {
  transition: all 0.3s ease;
}
.list-leave-active {
  position: absolute;
  transition: all 0.3s ease;
}
.list-leave-to {
  opacity: 0;
  transform: scale(0.95);
}
</style>
