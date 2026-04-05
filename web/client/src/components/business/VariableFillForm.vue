<template>
  <div class="space-y-4">
    <h3 class="text-sm font-mono font-bold text-white">Fill Variables</h3>

    <div class="space-y-3">
      <div v-for="v in variables" :key="v.name" class="space-y-1">
        <label class="block text-xs font-mono text-gray-400">
          {{ v.label || v.name }}
          <span v-if="v.required" class="text-red-400">*</span>
        </label>

        <!-- Text input -->
        <input
          v-if="v.type === 'text'"
          v-model="values[v.name]"
          class="w-full bg-[#0d1525] border border-white/10 rounded-lg px-3 py-2 text-sm font-mono text-white
                 focus:border-cyan-500/50 focus:outline-none transition-all"
          :placeholder="v.default || v.name"
        />

        <!-- Select dropdown -->
        <select
          v-else-if="v.type === 'select'"
          v-model="values[v.name]"
          class="w-full bg-[#0d1525] border border-white/10 rounded-lg px-3 py-2 text-sm text-white
                 focus:border-cyan-500/50 focus:outline-none transition-all"
        >
          <option value="">Select...</option>
          <option v-for="opt in (v.options || [])" :key="opt" :value="opt">{{ opt }}</option>
        </select>

        <!-- Textarea -->
        <textarea
          v-else-if="v.type === 'textarea'"
          v-model="values[v.name]"
          class="w-full bg-[#0d1525] border border-white/10 rounded-lg px-3 py-2 text-sm font-mono text-white
                 focus:border-cyan-500/50 focus:outline-none min-h-[80px] resize-y transition-all"
          :placeholder="v.default || v.name"
        ></textarea>
      </div>
    </div>

    <!-- Render Preview -->
    <div v-if="renderedContent" class="mt-4 p-3 rounded-lg bg-white/[0.03] border border-white/5">
      <label class="block text-xs font-mono text-gray-400 mb-2 tracking-wider">PREVIEW</label>
      <pre class="text-xs text-white/80 whitespace-pre-wrap font-mono break-words">{{ renderedContent }}</pre>
    </div>

    <!-- Actions -->
    <div class="flex justify-end gap-3 pt-2">
      <Button variant="ghost" @click="$emit('cancel')">Cancel</Button>
      <Button variant="primary" @click="handleCopy">
        {{ copied ? 'Copied!' : 'Copy to Clipboard' }}
      </Button>
    </div>
  </div>
</template>

<script setup>
import { reactive, computed, ref, onMounted } from 'vue';
import Button from '../base/Button.vue';
import { useTemplate } from '../../api/prompt.js';

const props = defineProps({
  template: {
    type: Object,
    required: true
  }
});

const emit = defineEmits(['cancel', 'used']);

const values = reactive({});
const copied = ref(false);

const variables = computed(() => props.template.variables || []);

const renderedContent = computed(() => {
  let content = props.template.content || '';
  return content.replace(/\{\{(\w+)\}\}/g, (match, varName) => {
    return values[varName] !== undefined && values[varName] !== ''
      ? values[varName]
      : match;
  });
});

onMounted(() => {
  for (const v of variables.value) {
    values[v.name] = v.default || '';
  }
});

async function handleCopy() {
  try {
    await useTemplate(props.template.id, { ...values });
    await navigator.clipboard.writeText(renderedContent.value);
    copied.value = true;
    setTimeout(() => {
      copied.value = false;
      emit('used');
    }, 2000);
  } catch {
    // fallback
    const ta = document.createElement('textarea');
    ta.value = renderedContent.value;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    copied.value = true;
    setTimeout(() => {
      copied.value = false;
      emit('used');
    }, 2000);
  }
}
</script>
