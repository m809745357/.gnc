<template>
  <Modal
    v-model="localVisible"
    :title="`EDIT_CONFIG: ${configName}`"
    :size="'lg'"
  >
    <template #icon>
      <span class="text-[#00f0ff] text-xl">✏️</span>
    </template>

    <template #default>
      <div v-if="loading" class="flex items-center justify-center py-12">
        <Spinner variant="circle" size="lg" />
      </div>

      <div v-else-if="error" class="flex flex-col items-center justify-center py-12">
        <div class="text-6xl mb-4">⚠</div>
        <p class="text-red-400 font-mono">{{ error }}</p>
      </div>

      <ConfigForm
        v-else
        v-model="formData"
        :loading="saving"
        :error-message="errorMessage"
        :is-create="false"
        @submit="handleSave"
        @cancel="handleClose"
      />
    </template>
  </Modal>
</template>

<script setup>
import { ref, watch } from 'vue'
import Modal from '../base/Modal.vue'
import ConfigForm from './ConfigForm.vue'
import Spinner from '../base/Spinner.vue'

const props = defineProps({
  visible: {
    type: Boolean,
    default: false
  },
  configName: {
    type: String,
    default: ''
  }
})

const emit = defineEmits(['close', 'updated'])

const localVisible = ref(props.visible)
const loading = ref(false)
const saving = ref(false)
const error = ref('')
const errorMessage = ref('')

const formData = ref({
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

watch(() => props.visible, async (newValue) => {
  localVisible.value = newValue
  if (newValue && props.configName) {
    await loadConfig()
  }
})

watch(localVisible, (newValue) => {
  if (!newValue) {
    emit('close')
  }
})

async function loadConfig() {
  try {
    loading.value = true
    error.value = ''

    const res = await fetch(`/api/configs/${props.configName}`)
    if (!res.ok) {
      const data = await res.json()
      throw new Error(data.error || 'GET_CONFIG_FAILED')
    }
    const config = await res.json()

    formData.value = {
      name: props.configName,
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
    }
  } catch (err) {
    error.value = err.message
  } finally {
    loading.value = false
  }
}

async function handleSave(data) {
  errorMessage.value = ''

  try {
    saving.value = true

    const content = {
      displayName: data.displayName || props.configName,
      website: data.website || null,
      authToken: data.authToken,
      baseUrl: data.baseUrl,
      models: {
        default: data.models.default,
        haiku: data.models.haiku || null,
        sonnet: data.models.sonnet || null,
        opus: data.models.opus || null,
        reasoning: data.models.reasoning || null
      }
    }

    const res = await fetch(`/api/configs/${props.configName}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(content)
    })

    const result = await res.json()
    if (!res.ok) {
      throw new Error(result.error || 'SAVE_FAILED')
    }

    localVisible.value = false
    emit('updated')
  } catch (err) {
    errorMessage.value = err.message
  } finally {
    saving.value = false
  }
}

function handleClose() {
  localVisible.value = false
}
</script>
