// web/client/src/router.js
import { createRouter, createWebHistory } from 'vue-router';
import ConfigList from './views/ConfigList.vue';
import WorkspaceList from './views/WorkspaceList.vue';
import NotificationSettings from './views/NotificationSettings.vue';
import TokenStats from './views/TokenStats.vue';
import SystemDashboard from './views/SystemDashboard.vue';
import BudgetManager from './views/BudgetManager.vue';
import DialogueStats from './views/DialogueStats.vue';
import TerminalView from './views/TerminalView.vue';
import PromptTemplates from './views/PromptTemplates.vue';
import ComponentShowcase from './components/design/ComponentShowcase.vue';
import BusinessShowcase from './components/design/BusinessShowcase.vue';

const routes = [
  { path: '/', redirect: '/config' },
  { path: '/config', name: 'config-list', component: ConfigList },
  { path: '/workspaces', name: 'workspace-list', component: WorkspaceList },
  { path: '/notifications', name: 'notification-settings', component: NotificationSettings },
  { path: '/stats', name: 'token-stats', component: TokenStats },
  { path: '/dashboard', name: 'system-dashboard', component: SystemDashboard },
  { path: '/budgets', name: 'budget-manager', component: BudgetManager },
  { path: '/dialogue', name: 'dialogue-stats', component: DialogueStats },
  { path: '/terminal', name: 'terminal', component: TerminalView },
  { path: '/prompts', name: 'prompt-templates', component: PromptTemplates },
  { path: '/design', name: 'component-showcase', component: ComponentShowcase },
  { path: '/business-design', name: 'business-showcase', component: BusinessShowcase }
];

const router = createRouter({
  history: createWebHistory(),
  routes
});

export default router;
