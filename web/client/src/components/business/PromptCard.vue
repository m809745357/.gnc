<template>
  <Card
    clickable
    variant="rich"
    :glow="isHovering"
    :leftBorder="true"
    @mouseenter="isHovering = true"
    @mouseleave="isHovering = false"
    @click="$emit('click', template)"
    class="group"
  >
    <div class="flex items-start gap-4 p-4">
      <!-- Category Badge -->
      <div class="shrink-0">
        <span class="inline-flex items-center px-2 py-1 text-xs font-mono font-semibold tracking-wider uppercase text-cyan-400 bg-cyan-500/10 border border-cyan-500/30 rounded">
          {{ template.category }}
        </span>
      </div>

      <!-- Content -->
      <div class="flex-1 min-w-0">
        <div class="flex items-start justify-between gap-2 mb-2">
          <h3 class="font-mono font-bold text-sm text-white uppercase tracking-wide truncate">
            {{ template.name }}
          </h3>
          <button
            @click.stop="$emit('toggle-favorite', template)"
            class="shrink-0 text-amber-400 hover:text-amber-300 transition-colors"
            :title="template.is_favorite ? 'Remove from favorites' : 'Add to favorites'"
          >
            {{ template.is_favorite ? '★' : '☆' }}
          </button>
        </div>

        <p v-if="template.description" class="text-xs text-gray-400 line-clamp-2 mb-3">
          {{ template.description }}
        </p>

        <!-- Variables -->
        <div v-if="variableCount > 0" class="flex flex-wrap items-center gap-2 mb-3">
          <template v-for="(v, idx) in template.variables.slice(0, 3)" :key="v.name">
            <span class="inline-flex items-center px-2 py-0.5 text-xs font-mono text-cyan-400 bg-cyan-500/10 border border-cyan-500/20 rounded">
              {{ varDisplay(v.name) }}
            </span>
            <span v-if="idx < Math.min(2, template.variables.length - 1)" class="text-cyan-500/30">→</span>
          </template>
          <span v-if="template.variables.length > 3" class="text-xs font-mono text-gray-500">
            +{{ template.variables.length - 3 }} more
          </span>
        </div>

        <!-- Tags -->
        <div v-if="template.tags && template.tags.length > 0" class="flex flex-wrap gap-1.5 mb-3">
          <span
            v-for="tag in template.tags"
            :key="tag"
            class="text-xs font-mono text-gray-500 bg-white/5 px-2 py-0.5 rounded"
          >
            #{{ tag }}
          </span>
        </div>

        <!-- Meta Info -->
        <div class="flex items-center gap-4 text-xs text-gray-500">
          <span>{{ variableCount }} variable{{ variableCount !== 1 ? 's' : '' }}</span>
          <span>Used {{ template.usage_count }} time{{ template.usage_count !== 1 ? 's' : '' }}</span>
        </div>
      </div>

      <!-- Actions -->
      <div class="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
        <Button size="sm" variant="primary" @click.stop="$emit('use', template)">
          Use
        </Button>
        <Button size="sm" variant="ghost" @click.stop="$emit('edit', template)">
          Edit
        </Button>
        <Button size="sm" variant="warning" @click.stop="$emit('delete', template)">
          Delete
        </Button>
      </div>
    </div>
  </Card>
</template>

<script setup>
import { ref, computed } from 'vue';
import Card from '../base/Card.vue';
import Button from '../base/Button.vue';

const props = defineProps({
  template: {
    type: Object,
    required: true
  }
});

defineEmits(['click', 'use', 'edit', 'delete', 'toggle-favorite']);

const isHovering = ref(false);

const variableCount = computed(() => (props.template.variables || []).length);

function varDisplay(name) {
  return '{{' + name + '}}';
}
</script>

<style scoped>
.line-clamp-2 {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
</style>
