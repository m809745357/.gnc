<template>
  <Card
    variant="rich"
    :glow="true"
    :scanline="true"
    :left-border="true"
    class="config-card-wrapper"
  >
    <div class="config-card-content">
      <!-- 配置信息 -->
      <div class="flex justify-between items-start mb-4">
        <div class="flex-1">
          <div class="flex items-center gap-3 mb-3">
            <h3 class="text-xl font-semibold font-mono text-white tracking-wide">{{ config.name }}</h3>
            <Badge v-if="config.isDefault" variant="warning" dot>DEFAULT</Badge>
          </div>
          <div class="flex items-center gap-2 text-sm">
            <span class="text-[#00f0ff]/60 font-mono">&gt;</span>
            <span class="text-lg">🤖</span>
            <span class="font-mono text-xs text-gray-400">{{ config.model }}</span>
          </div>
        </div>
      </div>

      <!-- 分隔线 -->
      <Divider class="my-4" />

      <!-- 按钮组 -->
      <div class="flex gap-2 flex-wrap">
        <Button
          @click="$emit('setDefault', config.name)"
          :disabled="config.isDefault"
          variant="primary"
          size="sm"
        >
          SET DEFAULT
        </Button>
        <Button
          @click="$emit('edit', config.name)"
          variant="ghost"
          size="sm"
        >
          EDIT
        </Button>
        <Button
          @click="$emit('delete', config.name)"
          variant="error"
          size="sm"
        >
          DELETE
        </Button>
        <Button
          @click="$emit('openTerminal', config.name)"
          variant="secondary"
          size="sm"
        >
          TERMINAL
        </Button>
      </div>
    </div>
  </Card>
</template>

<script setup>
import Card from '../base/Card.vue'
import Badge from '../base/Badge.vue'
import Button from '../base/Button.vue'
import Divider from '../base/Divider.vue'

const props = defineProps({
  config: {
    type: Object,
    required: true,
    validator: (v) => v.name && typeof v.model === 'string' && typeof v.isDefault === 'boolean'
  }
})

defineEmits(['setDefault', 'edit', 'delete', 'openTerminal', 'not-registered'])
</script>

<style scoped>
.config-card-wrapper {
  flex-direction: column;
  align-items: flex-start;
  padding: 1.5rem;
}

.config-card-content {
  position: relative;
  z-index: 1;
  width: 100%;
}
</style>
