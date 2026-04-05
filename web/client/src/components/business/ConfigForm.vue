<template>
  <form @submit.prevent="handleSubmit" class="config-form">
    <!-- 配置名称 (仅创建时显示) -->
    <Input
      v-if="isCreate"
      v-model="form.name"
      label="CONFIG_NAME"
      placeholder="my-config"
      required
      :error="errors.name"
    />

    <!-- 显示名称 -->
    <Input
      v-model="form.displayName"
      label="DISPLAY_NAME"
      placeholder="My AI Provider"
    />

    <!-- 网站地址 -->
    <Input
      v-model="form.website"
      label="WEBSITE"
      type="url"
      placeholder="https://example.com"
      hint="Optional"
    />

    <!-- API Token -->
    <div class="password-field">
      <Input
        v-model="form.authToken"
        label="AUTH_TOKEN"
        :type="showToken ? 'text' : 'password'"
        placeholder="sk-xxx or your-api-token"
        required
        :error="errors.authToken"
      />
      <Button
        type="button"
        @click="showToken = !showToken"
        variant="ghost"
        size="sm"
        class="toggle-password"
      >
        {{ showToken ? 'HIDE' : 'SHOW' }}
      </Button>
    </div>

    <!-- API Base URL -->
    <Input
      v-model="form.baseUrl"
      label="BASE_URL"
      type="url"
      placeholder="https://api.example.com/v1"
      required
      :error="errors.baseUrl"
    />

    <!-- 模型配置分隔线 -->
    <Divider text="MODELS_CONFIGURATION" />

    <!-- 模型配置 -->
    <div class="models-grid">
      <Input
        v-model="form.models.default"
        label="DEFAULT_MODEL"
        placeholder="claude-sonnet-4-20250514"
        required
        :error="errors.defaultModel"
      />
      <Input
        v-model="form.models.haiku"
        label="HAIKU_MODEL"
        placeholder="claude-haiku-4-..."
        hint="Optional"
      />
      <Input
        v-model="form.models.sonnet"
        label="SONNET_MODEL"
        placeholder="claude-sonnet-4-..."
        hint="Optional"
      />
      <Input
        v-model="form.models.opus"
        label="OPUS_MODEL"
        placeholder="claude-opus-4-..."
        hint="Optional"
      />
      <Input
        v-model="form.models.reasoning"
        label="REASONING_MODEL"
        placeholder="claude-4-..."
        hint="Optional"
        class="full-width"
      />
    </div>

    <!-- 错误消息 -->
    <div v-if="errorMessage" class="form-error">
      <span class="error-icon">✕</span>
      <span class="error-text">{{ errorMessage }}</span>
    </div>

    <!-- 表单按钮 -->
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
        {{ loading ? (isCreate ? 'CREATING...' : 'SAVING...') : (isCreate ? 'CREATE' : 'SAVE') }}
      </Button>
    </div>
  </form>
</template>

<script setup>
import { reactive, ref, watch, computed } from 'vue'
import Input from '../base/Input.vue'
import Button from '../base/Button.vue'
import Divider from '../base/Divider.vue'

const props = defineProps({
  modelValue: {
    type: Object,
    default: () => ({
      name: '',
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
    })
  },
  loading: {
    type: Boolean,
    default: false
  },
  errorMessage: {
    type: String,
    default: ''
  },
  isCreate: {
    type: Boolean,
    default: true
  }
})

const emit = defineEmits(['update:modelValue', 'submit', 'cancel'])

const form = reactive({ ...props.modelValue })
const showToken = ref(false)

const isCreate = computed(() => props.isCreate)

const errors = ref({})

watch(form, (newForm) => {
  emit('update:modelValue', { ...newForm })
}, { deep: true })

watch(() => props.modelValue, (newValue) => {
  Object.assign(form, newValue)
}, { deep: true })

const validateForm = () => {
  errors.value = {}

  if (isCreate.value) {
    if (!form.name || form.name.trim() === '') {
      errors.value.name = 'CONFIG_NAME_REQUIRED'
    } else if (!/^[a-zA-Z0-9_-]+$/.test(form.name)) {
      errors.value.name = 'INVALID_CONFIG_NAME_FORMAT (only letters, numbers, underscore, hyphen)'
    }
  }

  if (!form.authToken || form.authToken.trim() === '') {
    errors.value.authToken = 'AUTH_TOKEN_REQUIRED'
  }

  if (!form.baseUrl || form.baseUrl.trim() === '') {
    errors.value.baseUrl = 'BASE_URL_REQUIRED'
  }

  if (!form.models.default || form.models.default.trim() === '') {
    errors.value.defaultModel = 'DEFAULT_MODEL_REQUIRED'
  }

  return Object.keys(errors.value).length === 0
}

const handleSubmit = () => {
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
.config-form {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.password-field {
  position: relative;
}

.toggle-password {
  position: absolute;
  right: 0.5rem;
  top: 2.5rem;
  padding: 0.25rem 0.75rem;
  font-size: 0.75rem;
}

.models-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 1rem;
}

.models-grid .full-width {
  grid-column: 1 / -1;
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
