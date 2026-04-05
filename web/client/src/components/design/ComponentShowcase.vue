<template>
  <div class="component-showcase-page">
    <!-- Header -->
    <header class="showcase-header">
      <h1 class="showcase-title">GNC Design System</h1>
      <p class="showcase-subtitle">组件展示 - Component Showcase</p>
      <div class="showcase-meta">
        <Badge variant="primary" dot>32 Components</Badge>
        <Badge variant="success">Ready</Badge>
      </div>
    </header>

    <!-- Theme Switcher -->
    <div class="showcase-controls">
      <label>Theme: </label>
      <select v-model="currentTheme" @change="changeTheme" class="theme-select">
        <option value="default">🌌 Sci-Fi Dark</option>
        <option value="light">☀️ Light Mode</option>
        <option value="purple">🟣 Purple Creative</option>
      </select>
      <Button @click="goToBusinessShowcase" variant="secondary" size="sm">
        Business Components →
      </Button>
    </div>

    <!-- Buttons Section -->
    <section class="showcase-section">
      <h2 class="section-title">Buttons 按钮</h2>
      <div class="component-grid">
        <div class="demo-card">
          <h3>Variants 变体</h3>
          <div class="demo-content">
            <Button variant="primary">Primary</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="success">Success</Button>
            <Button variant="warning">Warning</Button>
            <Button variant="error">Error</Button>
            <Button variant="ghost">Ghost</Button>
          </div>
        </div>

        <div class="demo-card">
          <h3>Sizes 尺寸</h3>
          <div class="demo-content">
            <Button variant="primary" size="sm">Small</Button>
            <Button variant="primary" size="md">Medium</Button>
            <Button variant="primary" size="lg">Large</Button>
          </div>
        </div>

        <div class="demo-card">
          <h3>States 状态</h3>
          <div class="demo-content">
            <Button variant="primary" :loading="true">Loading</Button>
            <Button variant="primary" :disabled="true">Disabled</Button>
            <Button variant="primary">🚀 With Icon</Button>
          </div>
        </div>
      </div>
    </section>

    <!-- Input & Select Section -->
    <section class="showcase-section">
      <h2 class="section-title">Form Inputs 表单输入</h2>
      <div class="component-grid">
        <div class="demo-card">
          <h3>Text Input 文本输入</h3>
          <div class="demo-content">
            <Input v-model="inputValue" placeholder="my-workspace" label="WORKSPACE_NAME" required />
            <Input v-model="inputValue" placeholder="C:/Users/Administrator/projects" label="WORKSPACE_PATH" hint="Must be an absolute path, path must exist" required />
            <Input v-model="inputValue" label="WITH_ERROR" error="Path does not exist" />
          </div>
        </div>

        <div class="demo-card">
          <h3>Textarea 文本域</h3>
          <div class="demo-content">
            <Textarea v-model="textareaValue" label="DESCRIPTION" :rows="3" placeholder="Optional workspace description" />
            <Textarea v-model="textareaValue" label="WITH_ERROR" :rows="3" error="Description is too long" />
          </div>
        </div>

        <div class="demo-card">
          <h3>Select Dropdown 下拉</h3>
          <div class="demo-content">
            <Select v-model="selectValue" :options="selectOptions" placeholder="Choose option..." />
            <p>Selected: {{ selectValue || 'None' }}</p>
          </div>
        </div>

        <div class="demo-card">
          <h3>Checkbox 复选框</h3>
          <div class="demo-content">
            <Checkbox v-model="check1" label="Option One" />
            <Checkbox v-model="check2" label="Option Two" variant="switch" />
          </div>
        </div>

        <div class="demo-card">
          <h3>Radio 单选框</h3>
          <div class="demo-content">
            <Radio v-model="radioValue" :options="radioOptions" name="demo" />
          </div>
        </div>
      </div>
    </section>

    <!-- Badges & Avatars Section -->
    <section class="showcase-section">
      <h2 class="section-title">Badges & Avatars 徽章和头像</h2>
      <div class="component-grid">
        <div class="demo-card">
          <h3>Badge Variants 徽章变体</h3>
          <div class="demo-content">
            <Badge variant="primary">Primary</Badge>
            <Badge variant="success">Success</Badge>
            <Badge variant="warning">Warning</Badge>
            <Badge variant="error">Error</Badge>
          </div>
        </div>

        <div class="demo-card">
          <h3>Badge Dot Mode 点状模式</h3>
          <div class="demo-content">
            <Badge variant="primary" dot></Badge>
            <Badge variant="success" dot></Badge>
            <Badge variant="warning" dot></Badge>
            <Badge variant="error" dot></Badge>
          </div>
        </div>

        <div class="demo-card">
          <h3>Avatar Sizes 头像尺寸</h3>
          <div class="demo-content">
            <Avatar size="xs" alt="XS" />
            <Avatar size="sm" alt="SM" />
            <Avatar size="md" alt="MD" />
            <Avatar size="lg" alt="LG" />
            <Avatar size="xl" alt="XL" />
          </div>
        </div>

        <div class="demo-card">
          <h3>Avatar Status 头像状态</h3>
          <div class="demo-content">
            <Avatar size="md" status="online" alt="Online" />
            <Avatar size="md" status="offline" alt="Offline" />
            <Avatar size="md" status="away" alt="Away" />
            <Avatar size="md" status="busy" alt="Busy" />
          </div>
        </div>
      </div>
    </section>

    <!-- Divider & Spinner Section -->
    <section class="showcase-section">
      <h2 class="section-title">Dividers & Spinners 分割线和加载</h2>
      <div class="component-grid">
        <div class="demo-card">
          <h3>Horizontal Divider 水平分割线</h3>
          <Divider />
          <Divider text="Section 1" />
          <Divider dashed />
        </div>

        <div class="demo-card">
          <h3>Spinner Variants 加载动画</h3>
          <div class="demo-content">
            <Spinner variant="circle" />
            <Spinner variant="dots" />
            <Spinner variant="bar" />
            <Spinner variant="pulse" />
          </div>
        </div>

        <div class="demo-card">
          <h3>Spinner Sizes 加载尺寸</h3>
          <div class="demo-content">
            <Spinner variant="circle" size="sm" />
            <Spinner variant="circle" size="md" />
            <Spinner variant="circle" size="lg" />
          </div>
        </div>
      </div>
    </section>

    <!-- Card Examples -->
    <section class="showcase-section">
      <h2 class="section-title">Cards 卡片示例</h2>
      <div class="component-grid">
        <Card clickable hoverable>
          <h3>Clickable Card</h3>
          <p>This card can be clicked and has hover effects.</p>
        </Card>

        <Card>
          <h3>Regular Card</h3>
          <p>A standard card without special behaviors.</p>
        </Card>

        <Card status="active">
          <h3>Card with Status</h3>
          <p>This card has an active status indicator.</p>
        </Card>

        <Card variant="rich" :glow="true" :scanline="true" :left-border="true">
          <h3>Rich Style Card</h3>
          <p>With glow, scanline, and left border effects.</p>
        </Card>
      </div>
    </section>

    <!-- Modal Section -->
    <section class="showcase-section">
      <h2 class="section-title">Modal 模态框</h2>
      <div class="component-grid">
        <div class="demo-card">
          <h3>Modal Sizes 模态框尺寸</h3>
          <div class="demo-content">
            <Button @click="showModal = 'sm'" variant="primary">Small Modal</Button>
            <Button @click="showModal = 'md'" variant="primary">Medium Modal</Button>
            <Button @click="showModal = 'lg'" variant="primary">Large Modal</Button>
          </div>
        </div>
      </div>
    </section>

    <!-- ConfirmDialog Section -->
    <section class="showcase-section">
      <h2 class="section-title">ConfirmDialog 确认对话框</h2>
      <div class="component-grid">
        <div class="demo-card">
          <h3>Dialog Types 对话框类型</h3>
          <div class="demo-content">
            <Button @click="showConfirmDialog('info')" variant="primary">Info</Button>
            <Button @click="showConfirmDialog('warning')" variant="warning">Warning</Button>
            <Button @click="showConfirmDialog('danger')" variant="error">Danger</Button>
          </div>
        </div>

        <div class="demo-card">
          <h3>With Details 带详细信息</h3>
          <div class="demo-content">
            <Button @click="showDetailedDialog" variant="primary">Show Details</Button>
          </div>
        </div>
      </div>
    </section>

    <!-- Toast Section -->
    <section class="showcase-section">
      <h2 class="section-title">Toast 消息提示</h2>
      <div class="component-grid">
        <div class="demo-card">
          <h3>Toast Types 消息类型</h3>
          <div class="demo-content">
            <Button @click="showToast('success')" variant="success">Success</Button>
            <Button @click="showToast('error')" variant="error">Error</Button>
            <Button @click="showToast('warning')" variant="warning">Warning</Button>
            <Button @click="showToast('info')" variant="primary">Info</Button>
          </div>
        </div>
      </div>
    </section>

    <!-- Progress & Sliders Section -->
    <section class="showcase-section">
      <h2 class="section-title">Progress & Sliders 进度和滑块</h2>
      <div class="component-grid">
        <div class="demo-card">
          <h3>Progress Bar 进度条</h3>
          <div class="demo-content">
            <ProgressBar label="Normal" :value="60" :max="100" />
            <ProgressBar label="Warning" :value="85" :max="100" :warning-threshold="80" />
            <ProgressBar label="Exceeded" :value="105" :max="100" />
            <ProgressBar label="Tokens" :value="75000" :max="100000" unit=" tokens" />
          </div>
        </div>

        <div class="demo-card">
          <h3>Slider 滑块</h3>
          <div class="demo-content">
            <Slider v-model="sliderValue" label="Threshold" :min="50" :max="95" :step="5" unit="%" :marks="[80, 90]" />
            <p class="text-sm text-gray-400">Value: {{ sliderValue }}%</p>
          </div>
        </div>

        <div class="demo-card">
          <h3>Toggle 开关</h3>
          <div class="demo-content">
            <Toggle v-model="toggle1" label="Enable notifications" />
            <Toggle v-model="toggle2" active-label="ON" inactive-label="OFF" />
            <Toggle v-model="toggle3" :disabled="true" label="Disabled toggle" />
          </div>
        </div>
      </div>
    </section>

    <!-- EmptyState & StatCard Section -->
    <section class="showcase-section">
      <h2 class="section-title">States & Cards 状态和卡片</h2>
      <div class="component-grid">
        <div class="demo-card">
          <h3>Empty State 空状态</h3>
          <div class="demo-content">
            <EmptyState
              icon="◈"
              title="NO DATA FOUND"
              description="There are no items to display at the moment."
            />
          </div>
        </div>

        <div class="demo-card">
          <h3>Stat Card 统计卡片</h3>
          <div class="demo-content">
            <StatCard icon="✓" label="SUCCESS" :value="42" variant="success" />
            <StatCard icon="⚡" label="WARNINGS" :value="3" variant="warning" />
            <StatCard icon="⚠" label="ERRORS" :value="1" variant="error" />
          </div>
        </div>

        <div class="demo-card">
          <h3>Stat Card Grid 统计网格</h3>
          <div class="stat-grid">
            <StatCard icon="⚠" label="EXCEEDED" :value="2" variant="error" />
            <StatCard icon="⚡" label="WARNINGS" :value="5" variant="warning" />
            <StatCard icon="✓" label="NORMAL" :value="18" variant="success" />
            <StatCard icon="∑" label="TOTAL" :value="25" variant="default" />
          </div>
        </div>
      </div>
    </section>

    <!-- TokenGrid Section -->
    <section class="showcase-section">
      <h2 class="section-title">Token Grid 令牌网格</h2>
      <div class="demo-card">
        <h3>Usage Statistics 使用统计</h3>
        <TokenGrid
          :items="tokenGridItems"
          :columns="3"
          title="Token Usage Overview"
          show-total
          clickable
          @item-click="handleTokenClick"
        />
      </div>
    </section>

    <!-- Footer -->
    <footer class="showcase-footer">
      <Divider text="End of Showcase" dashed />
      <p class="footer-text">
        GNC Design System © 2026 | Sci-Fi Tech Aesthetics
      </p>
    </footer>

    <!-- Modal Demo -->
    <Modal v-model="showModal" title="Demo Modal" :size="showModal || 'md'">
      <p>This is a demo modal with sci-fi styling. It features:</p>
      <ul>
        <li>Glowing border effects</li>
        <li>Decorative corner elements</li>
        <li>Animated scan line</li>
        <li>Backdrop blur overlay</li>
      </ul>
      <template #footer>
        <Button variant="secondary" @click="showModal = false">Cancel</Button>
        <Button variant="primary" @click="showModal = false">Confirm</Button>
      </template>
    </Modal>

    <!-- Toast Demo -->
    <Toast ref="toastRef" />

    <!-- ConfirmDialog Demo -->
    <ConfirmDialog
      v-model:show="showConfirm"
      :type="confirmDialogType"
      :title="confirmDialogType === 'danger' ? 'DELETE ITEM' : confirmDialogType === 'warning' ? 'WARNING' : 'CONFIRM ACTION'"
      :message="confirmDialogType === 'danger' ? 'This action cannot be undone.' : confirmDialogType === 'warning' ? 'Are you sure you want to proceed?' : 'Please confirm this action.'"
      confirm-text="CONFIRM"
      cancel-text="CANCEL"
      @confirm="handleConfirmDialogConfirm"
      @cancel="handleConfirmDialogCancel"
    />
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useTheme } from '@/composables/useTheme'
import Button from '../base/Button.vue'
import Card from '../base/Card.vue'
import Input from '../base/Input.vue'
import Textarea from '../base/Textarea.vue'
import Select from '../base/Select.vue'
import Checkbox from '../base/Checkbox.vue'
import Radio from '../base/Radio.vue'
import Badge from '../base/Badge.vue'
import Avatar from '../base/Avatar.vue'
import Divider from '../base/Divider.vue'
import Spinner from '../base/Spinner.vue'
import Modal from '../base/Modal.vue'
import Toast from '../base/Toast.vue'
import ConfirmDialog from '../base/ConfirmDialog.vue'
import TokenGrid from '../base/TokenGrid.vue'
import ProgressBar from '../base/ProgressBar.vue'
import Slider from '../base/Slider.vue'
import Toggle from '../base/Toggle.vue'
import EmptyState from '../base/EmptyState.vue'
import StatCard from '../base/StatCard.vue'

const router = useRouter()
const { currentTheme, setTheme } = useTheme()

const inputValue = ref('')
const textareaValue = ref('')
const selectValue = ref('')
const check1 = ref(false)
const check2 = ref(false)
const radioValue = ref('')
const showModal = ref(false)
const showConfirm = ref(false)
const confirmDialogType = ref('warning')
const toastRef = ref(null)
const sliderValue = ref(80)
const toggle1 = ref(true)
const toggle2 = ref(false)
const toggle3 = ref(false)

const selectOptions = ['Option A', 'Option B', 'Option C']
const radioOptions = ['Choice 1', 'Choice 2', 'Choice 3']

const tokenGridItems = ref([
  { id: 1, label: 'Input Tokens', value: 125000, unit: 'tokens', progress: 75, icon: '⬆️' },
  { id: 2, label: 'Output Tokens', value: 84500, unit: 'tokens', progress: 50, icon: '⬇️' },
  { id: 3, label: 'Total Cost', value: 0.32, unit: 'USD', progress: 25, icon: '💰' }
])

const changeTheme = () => {
  setTheme(currentTheme.value)
}

const goToBusinessShowcase = () => {
  router.push('/business-design')
}

const showToast = (type) => {
  if (toastRef.value) {
    const messages = {
      success: { title: 'Success', message: 'Operation completed successfully!' },
      error: { title: 'Error', message: 'Something went wrong!' },
      warning: { title: 'Warning', message: 'Please check your input!' },
      info: { title: 'Info', message: 'This is an informational message.' }
    }
    const { title, message } = messages[type]
    toastRef.value[type]({ title, message })
  }
}

const handleTokenClick = ({ item }) => {
  console.log('Token item clicked:', item)
}

const showConfirmDialog = (type) => {
  confirmDialogType.value = type
  showConfirm.value = true
}

const showDetailedDialog = () => {
  confirmDialogType.value = 'info'
  showConfirm.value = true
}

const handleConfirmDialogConfirm = () => {
  console.log('Confirmed:', confirmDialogType.value)
  showConfirm.value = false
}

const handleConfirmDialogCancel = () => {
  console.log('Cancelled')
  showConfirm.value = false
}
</script>

<style scoped>
.component-showcase-page {
  max-width: 1400px;
  margin: 0 auto;
  padding: var(--gnc-spacing-8);
  font-family: var(--gnc-font-mono);
}

.showcase-header {
  text-align: center;
  margin-bottom: var(--gnc-spacing-12);
  padding: var(--gnc-spacing-8);
  background: var(--gnc-bg-secondary);
  border: 1px solid var(--gnc-border-default);
  border-radius: var(--gnc-radius-lg);
  position: relative;
  overflow: hidden;
}

.showcase-header::before {
  content: '';
  position: absolute;
  inset: 0;
  background: repeating-linear-gradient(
    0deg,
    transparent,
    transparent 1px,
    rgba(0, 240, 255, 0.03) 1px,
    rgba(0, 240, 255, 0.03) 2px
  );
  background-size: 100% 4px;
  animation: header-scan 20s linear infinite;
  pointer-events: none;
}

@keyframes header-scan {
  0% {
    transform: translateY(-100%);
  }
  100% {
    transform: translateY(100%);
  }
}

.showcase-title {
  font-family: var(--gnc-font-display);
  font-size: var(--gnc-text-4xl);
  font-weight: var(--gnc-font-extrabold);
  color: var(--gnc-primary);
  margin: 0 0 var(--gnc-spacing-2) 0;
  text-transform: uppercase;
  letter-spacing: var(--gnc-tracking-wider);
  text-shadow: 0 0 20px var(--gnc-primary-dim),
               0 0 40px rgba(0, 240, 255, 0.1);
  position: relative;
  z-index: 1;
}

.showcase-subtitle {
  font-size: var(--gnc-text-lg);
  color: var(--gnc-text-secondary);
  margin: 0 0 var(--gnc-spacing-4) 0;
  position: relative;
  z-index: 1;
}

.showcase-meta {
  display: flex;
  gap: var(--gnc-spacing-3);
  justify-content: center;
}

.showcase-controls {
  display: flex;
  align-items: center;
  gap: var(--gnc-spacing-4);
  margin-bottom: var(--gnc-spacing-8);
  padding: var(--gnc-spacing-4);
  background: var(--gnc-bg-secondary);
  border: 1px solid var(--gnc-border-default);
  border-radius: var(--gnc-radius-base);
  justify-content: center;
}

.theme-select {
  padding: var(--gnc-spacing-2) var(--gnc-spacing-4);
  font-family: var(--gnc-font-mono);
  font-size: var(--gnc-text-sm);
  color: var(--gnc-text-primary);
  background-color: var(--gnc-bg-primary);
  border: 1px solid var(--gnc-border-default);
  border-radius: var(--gnc-radius-base);
  cursor: pointer;
}

.showcase-section {
  margin-bottom: var(--gnc-spacing-12);
}

.section-title {
  font-family: var(--gnc-font-display);
  font-size: var(--gnc-text-2xl);
  font-weight: var(--gnc-font-bold);
  color: var(--gnc-text-primary);
  margin: 0 0 var(--gnc-spacing-6) 0;
  text-transform: uppercase;
  letter-spacing: var(--gnc-tracking-wide);
  border-bottom: 1px solid var(--gnc-border-subtle);
  padding-bottom: var(--gnc-spacing-3);
}

.component-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
  gap: var(--gnc-spacing-6);
}

.demo-card {
  background-color: var(--gnc-bg-secondary);
  border: 1px solid var(--gnc-border-default);
  border-radius: var(--gnc-radius-lg);
  padding: var(--gnc-spacing-6);
  transition: all var(--gnc-duration-base) var(--gnc-ease-default);
}

.demo-card:hover {
  border-color: var(--gnc-primary-border);
  box-shadow: var(--gnc-shadow-glow-sm);
}

.demo-card h3 {
  font-size: var(--gnc-text-base);
  font-weight: var(--gnc-font-semibold);
  color: var(--gnc-primary);
  margin: 0 0 var(--gnc-spacing-4) 0;
  text-transform: uppercase;
  letter-spacing: var(--gnc-tracking-wide);
}

.demo-content {
  display: flex;
  flex-direction: column;
  gap: var(--gnc-spacing-3);
}

.demo-content > * {
  margin: 0;
}

.showcase-footer {
  margin-top: var(--gnc-spacing-16);
}

.footer-text {
  text-align: center;
  font-size: var(--gnc-text-sm);
  color: var(--gnc-text-muted);
  margin: 0;
}

/* 添加一些间距 */
.demo-content > * + * {
  margin-top: var(--gnc-spacing-2);
}

/* Stat Grid for demo */
.stat-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  gap: var(--gnc-spacing-4);
}
</style>
