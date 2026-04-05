<template>
  <Modal
    v-model="localVisible"
    title="NEW_CONFIG"
    :size="'lg'"
  >
    <template #icon>
      <span class="text-[#00f0ff] text-xl">➕</span>
    </template>

    <ConfigForm
      v-model="formData"
      :loading="creating"
      :error-message="errorMessage"
      :is-create="true"
      @submit="handleCreate"
      @cancel="handleClose"
    />
  </Modal>
</template>

<script setup>
import { ref, watch } from 'vue'
import Modal from '../base/Modal.vue'
import ConfigForm from './ConfigForm.vue'

const props = defineProps({
  visible: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['close', 'created'])

const localVisible = ref(props.visible)
const creating = ref(false)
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

watch(() => props.visible, (newValue) => {
  localVisible.value = newValue
  if (newValue) {
    resetForm()
  }
})

watch(localVisible, (newValue) => {
  if (!newValue) {
    emit('close')
  }
})

function resetForm() {
  formData.value = {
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
  }
  errorMessage.value = ''
}

async function handleCreate(data) {
  errorMessage.value = ''

  try {
    creating.value = true

    const content = {
      displayName: data.displayName || data.name,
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

    const res = await fetch('/api/configs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: data.name.trim(), content })
    })

    const result = await res.json()
    if (!res.ok) {
      throw new Error(result.error || 'CREATE_FAILED')
    }

    localVisible.value = false
    emit('created')
  } catch (err) {
    errorMessage.value = err.message
  } finally {
    creating.value = false
  }
}

function handleClose() {
  localVisible.value = false
}
</script>
