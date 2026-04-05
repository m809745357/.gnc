<template>
  <div class="slider-wrapper">
    <label class="slider-label">
      <span class="label-text">
        <span class="text-[#00f0ff]">&gt;</span>
        {{ label }}
      </span>
      <span class="slider-value">{{ modelValue }}{{ unit }}</span>
    </label>
    <input
      type="range"
      :value="modelValue"
      :min="min"
      :max="max"
      :step="step"
      :disabled="disabled"
      class="slider-input"
      @input="handleInput"
    >
    <div class="slider-track">
      <div class="slider-fill" :style="{ width: fillPercentage + '%' }"></div>
      <div
        v-for="mark in marks"
        :key="mark"
        class="slider-mark"
        :style="{ left: ((mark - min) / (max - min) * 100) + '%' }"
      ></div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  modelValue: {
    type: Number,
    default: 50
  },
  label: {
    type: String,
    default: ''
  },
  min: {
    type: Number,
    default: 0
  },
  max: {
    type: Number,
    default: 100
  },
  step: {
    type: Number,
    default: 1
  },
  unit: {
    type: String,
    default: ''
  },
  marks: {
    type: Array,
    default: () => []
  },
  disabled: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['update:modelValue', 'change'])

const fillPercentage = computed(() => {
  return ((props.modelValue - props.min) / (props.max - props.min)) * 100
})

const handleInput = (event) => {
  const value = Number(event.target.value)
  emit('update:modelValue', value)
  emit('change', value)
}
</script>

<style scoped>
.slider-wrapper {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.slider-label {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 14px;
  font-family: 'JetBrains Mono', monospace;
  color: #00f0ff;
}

.label-text {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.slider-value {
  color: #ffffff;
  font-variant-numeric: tabular-nums;
}

.slider-input {
  -webkit-appearance: none;
  appearance: none;
  width: 100%;
  height: 8px;
  background: transparent;
  cursor: pointer;
  position: relative;
  z-index: 2;
}

.slider-input::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 20px;
  height: 20px;
  background: #0d1525;
  border: 2px solid #00f0ff;
  border-radius: 50%;
  cursor: pointer;
  box-shadow: 0 0 10px rgba(0, 240, 255, 0.5);
  transition: all 0.2s ease;
}

.slider-input::-webkit-slider-thumb:hover {
  transform: scale(1.1);
  box-shadow: 0 0 15px rgba(0, 240, 255, 0.8);
}

.slider-input::-moz-range-thumb {
  width: 20px;
  height: 20px;
  background: #0d1525;
  border: 2px solid #00f0ff;
  border-radius: 50%;
  cursor: pointer;
  box-shadow: 0 0 10px rgba(0, 240, 255, 0.5);
  transition: all 0.2s ease;
}

.slider-input::-moz-range-thumb:hover {
  transform: scale(1.1);
  box-shadow: 0 0 15px rgba(0, 240, 255, 0.8);
}

.slider-input:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

.slider-input:disabled::-webkit-slider-thumb {
  background: #6b7280;
  border-color: #6b7280;
  box-shadow: none;
}

.slider-input:disabled::-moz-range-thumb {
  background: #6b7280;
  border-color: #6b7280;
  box-shadow: none;
}

.slider-track {
  position: relative;
  width: 100%;
  height: 8px;
  background: rgba(0, 240, 255, 0.1);
  border: 1px solid rgba(0, 240, 255, 0.2);
  border-radius: 4px;
  margin-top: -8px;
  pointer-events: none;
}

.slider-fill {
  position: absolute;
  top: 0;
  left: 0;
  height: 100%;
  background: linear-gradient(90deg, rgba(0, 240, 255, 0.3), #00f0ff);
  border-radius: 4px;
  transition: width 0.1s ease;
}

.slider-mark {
  position: absolute;
  top: 0;
  width: 2px;
  height: 100%;
  background: rgba(0, 240, 255, 0.4);
  transform: translateX(-50%);
}

.slider-input:disabled ~ .slider-track .slider-fill {
  background: rgba(107, 114, 128, 0.3);
}
</style>
