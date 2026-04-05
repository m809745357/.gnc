<template>
  <form @submit.prevent="handleSubmit" class="workspace-form">
    <Input
      v-model="form.name"
      label="WORKSPACE_NAME"
      placeholder="my-workspace"
      required
      :error="errors.name"
    />

    <Input
      v-model="form.path"
      label="WORKSPACE_PATH"
      type="text"
      placeholder="C:/Users/Administrator/projects"
      hint="Must be an absolute path, path must exist"
      required
      :error="errors.path"
    />

    <Select
      v-model="form.shell"
      label="SHELL_TYPE"
      :options="shellOptions"
      placeholder="Select shell type"
    />

    <Textarea
      v-model="form.description"
      label="DESCRIPTION"
      :rows="3"
      placeholder="Optional workspace description"
    />

    <div v-if="errorMessage" class="form-error">
      <span class="error-icon">✕</span>
      <span class="error-text">{{ errorMessage }}</span>
    </div>

    <div class="form-actions">
      <Button
        type="button"
        variant="ghost"
        @click="handleCancel"
      >
        CANCEL
      </Button>
      <Button
        type="submit"
        variant="primary"
        :loading="loading"
      >
        {{ isEdit ? 'UPDATE' : 'CREATE' }}
      </Button>
    </div>
  </form>
</template>

<script setup>
import { reactive, ref, watch, computed } from 'vue'
import { createWorkspace, updateWorkspace } from '@/api/workspace'
import Input from '../base/Input.vue'
import Textarea from '../base/Textarea.vue'
import Select from '../base/Select.vue'
import Button from '../base/Button.vue'

const props = defineProps({
  modelValue: {
    type: Object,
    default: () => ({
      name: '',
      path: '',
      shell: 'powershell',
      description: ''
    })
  },
  workspaceId: {
    type: String,
    default: ''
  },
  errorMessage: {
    type: String,
    default: ''
  }
})

const emit = defineEmits(['update:modelValue', 'submit', 'cancel'])

const loading = ref(false)

const form = reactive({ ...props.modelValue })

const isEdit = computed(() => !!props.workspaceId)

const shellOptions = [
  { label: 'PowerShell (Recommended)', value: 'powershell' },
  { label: 'PowerShell 5.1', value: 'powershell-legacy' },
  { label: 'Git Bash', value: 'git-bash' },
  { label: 'Command Prompt (CMD)', value: 'cmd' }
]

const errors = ref({})

watch(form, (newForm) => {
  emit('update:modelValue', { ...newForm })
}, { deep: true })

watch(() => props.modelValue, (newValue) => {
  Object.assign(form, newValue)
}, { deep: true })

const validateForm = () => {
  errors.value = {}

  if (!form.name || form.name.trim() === '') {
    errors.value.name = 'Workspace name is required'
  }

  if (!form.path || form.path.trim() === '') {
    errors.value.path = 'Workspace path is required'
  }

  return Object.keys(errors.value).length === 0
}

const handleSubmit = async () => {
  if (!validateForm()) {
    return
  }

  emit('submit', { ...form })
}

const handleCancel = () => {
  emit('cancel')
}
</script>

<style scoped>
.workspace-form {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.form-error {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.75rem;
  background: rgba(239, 68, 68, 0.1);
  border: 1px solid rgba(239, 68, 68, 0.3);
  border-radius: 8px;
}

.error-icon {
  color: #ef4444;
  font-size: 1rem;
}

.error-text {
  color: #f87171;
  font-size: 14px;
  font-family: 'JetBrains Mono', monospace;
}

.form-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.75rem;
  margin-top: 0.5rem;
}
</style>
