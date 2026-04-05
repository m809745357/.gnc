<template>
  <form @submit.prevent="handleSubmit" class="space-y-5">
    <Input
      v-model="form.name"
      label="TEMPLATE NAME"
      placeholder="E.G. CODE_REVIEW"
      required
    />

    <Textarea
      v-model="form.description"
      label="DESCRIPTION"
      placeholder="Describe the template purpose..."
      :rows="2"
    />

    <Select
      v-model="form.category"
      label="CATEGORY"
      :options="categoryOptions"
      required
    />

    <!-- Template Content -->
    <div>
      <label class="block text-xs font-mono text-gray-400 mb-1.5 tracking-wider">CONTENT</label>
      <textarea
        v-model="form.content"
        class="w-full bg-[#0d1525] border border-white/10 rounded-lg p-3 text-sm font-mono text-white
               focus:border-cyan-500/50 focus:outline-none focus:ring-1 focus:ring-cyan-500/20
               min-h-[160px] resize-y transition-all"
        placeholder="Use {{variable}} syntax for dynamic values&#10;E.G. Please review {{file_path}} for {{focus_area}}"
        required
        @input="detectVariables"
      ></textarea>
    </div>

    <!-- Detected Variables -->
    <div v-if="form.variables && form.variables.length > 0" class="space-y-3">
      <label class="block text-xs font-mono text-gray-400 tracking-wider">
        DETECTED VARIABLES ({{ form.variables.length }})
      </label>
      <div class="space-y-2">
        <div
          v-for="v in form.variables"
          :key="v.name"
          class="flex items-center gap-3 p-2.5 rounded-lg bg-white/[0.03] border border-white/5"
        >
          <code class="text-cyan-400 text-xs font-mono min-w-[100px]">{{ varDisplay(v.name) }}</code>
          <select
            v-model="v.type"
            class="bg-[#0d1525] border border-white/10 rounded px-2 py-1 text-xs text-white"
          >
            <option value="text">Text</option>
            <option value="select">Select</option>
            <option value="textarea">Multiline</option>
          </select>
          <input
            v-model="v.label"
            placeholder="Label"
            class="flex-1 bg-[#0d1525] border border-white/10 rounded px-2 py-1 text-xs text-white"
          />
          <label class="flex items-center gap-1 text-xs text-gray-400">
            <input type="checkbox" v-model="v.required" class="accent-cyan-500" />
            Required
          </label>
        </div>
      </div>
    </div>

    <!-- Tags -->
    <div>
      <label class="block text-xs font-mono text-gray-400 mb-1.5 tracking-wider">TAGS</label>
      <Input
        v-model="tagsInput"
        placeholder="review,security,quality..."
      />
    </div>

    <!-- Error Message -->
    <div v-if="errorMessage" class="flex items-center gap-2 text-red-400 text-xs bg-red-500/10 border border-red-500/20 rounded p-2">
      <span>✕</span>
      <span>{{ errorMessage }}</span>
    </div>

    <!-- Action Buttons -->
    <div class="flex justify-end gap-3 pt-2 border-t border-white/5">
      <Button type="button" variant="ghost" @click="$emit('cancel')">Cancel</Button>
      <Button type="submit" variant="primary">{{ isEdit ? 'Update' : 'Create' }}</Button>
    </div>
  </form>
</template>

<script setup>
import { reactive, watch, ref, onMounted } from 'vue';
import Input from '../base/Input.vue';
import Textarea from '../base/Textarea.vue';
import Select from '../base/Select.vue';
import Button from '../base/Button.vue';

const props = defineProps({
  modelValue: {
    type: Object,
    default: () => ({
      name: '',
      description: '',
      category: 'custom',
      content: '',
      variables: [],
      tags: []
    })
  },
  isEdit: {
    type: Boolean,
    default: false
  },
  errorMessage: {
    type: String,
    default: ''
  }
});

const emit = defineEmits(['submit', 'cancel', 'update:modelValue']);

const form = reactive({ ...props.modelValue });
const tagsInput = ref((form.tags || []).join(', '));

const categoryOptions = [
  { value: 'coding', label: 'Coding' },
  { value: 'review', label: 'Review' },
  { value: 'docs', label: 'Docs' },
  { value: 'testing', label: 'Testing' },
  { value: 'custom', label: 'Custom' }
];

watch(() => props.modelValue, (val) => {
  Object.assign(form, val);
  tagsInput.value = (val.tags || []).join(', ');
}, { deep: true });

function varDisplay(name) {
  return '{{' + name + '}}';
}

function detectVariables() {
  const regex = /\{\{(\w+)\}\}/g;
  const found = new Set();
  let match;
  while ((match = regex.exec(form.content)) !== null) {
    found.add(match[1]);
  }

  const existing = new Map((form.variables || []).map(v => [v.name, v]));
  form.variables = [...found].map(name =>
    existing.get(name) || { name, type: 'text', required: true, label: name }
  );
}

function handleSubmit() {
  const tags = tagsInput.value
    .split(',')
    .map(t => t.trim())
    .filter(Boolean);

  emit('update:modelValue', { ...form, tags });
  emit('submit');
}

onMounted(() => {
  if (form.content) detectVariables();
});
</script>
