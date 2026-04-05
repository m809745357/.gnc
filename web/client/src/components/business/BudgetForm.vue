<template>
  <form @submit.prevent="handleSubmit" class="budget-form">
    <Select
      v-model="form.config_name"
      label="CONFIG NAME"
      :options="configOptions"
      :disabled="isEdit"
      placeholder="SELECT CONFIG"
      required
    />

    <Select
      v-model="form.period"
      label="PERIOD"
      :options="periodOptions"
      required
    />

    <div class="form-row">
      <Input
        v-model.number="form.token_limit"
        label="TOKEN LIMIT"
        type="number"
        placeholder="E.G. 100000"
        :min="0"
      />

      <Input
        v-model.number="form.cost_limit"
        label="COST LIMIT ($)"
        type="number"
        placeholder="E.G. 1.00"
        :min="0"
        :step="0.01"
      />
    </div>

    <Slider
      v-model.number="form.alert_threshold"
      label="ALERT THRESHOLD"
      :min="50"
      :max="95"
      :step="5"
      unit="%"
      :marks="[80, 90]"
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
      >
        {{ isEdit ? 'UPDATE' : 'CREATE' }}
      </Button>
    </div>
  </form>
</template>

<script setup>
import { reactive, watch, computed } from 'vue'
import Input from '../base/Input.vue'
import Select from '../base/Select.vue'
import Slider from '../base/Slider.vue'
import Button from '../base/Button.vue'

const props = defineProps({
  modelValue: {
    type: Object,
    default: () => ({
      config_name: '',
      period: 'daily',
      token_limit: null,
      cost_limit: null,
      alert_threshold: 80
    })
  },
  configs: {
    type: Array,
    default: () => []
  },
  isEdit: {
    type: Boolean,
    default: false
  },
  errorMessage: {
    type: String,
    default: ''
  }
})

const emit = defineEmits(['update:modelValue', 'submit', 'cancel'])

const form = reactive({ ...props.modelValue })

const configOptions = computed(() => {
  return props.configs.map(config => ({
    label: config,
    value: config
  }))
})

const periodOptions = [
  { label: 'DAILY', value: 'daily' },
  { label: 'WEEKLY', value: 'weekly' },
  { label: 'MONTHLY', value: 'monthly' }
]

watch(form, (newForm) => {
  emit('update:modelValue', { ...newForm })
}, { deep: true })

watch(() => props.modelValue, (newValue) => {
  Object.assign(form, newValue)
}, { deep: true })

const handleSubmit = () => {
  emit('submit', { ...form })
}

const handleCancel = () => {
  emit('cancel')
}
</script>

<style scoped>
.budget-form {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.form-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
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

@media (max-width: 640px) {
  .form-row {
    grid-template-columns: 1fr;
  }
}
</style>
