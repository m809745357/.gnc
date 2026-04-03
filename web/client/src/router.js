// web/client/src/router.js
import { createRouter, createWebHistory } from 'vue-router';
import ConfigList from './components/ConfigList.vue';
import WorkspaceList from './components/WorkspaceList.vue';
import WorkspaceDetail from './components/WorkspaceDetail.vue';
import NotificationSettings from './views/NotificationSettings.vue';
import TokenStats from './components/TokenStats.vue';
import SystemDashboard from './components/SystemDashboard.vue';
import BudgetManager from './components/BudgetManager.vue';
import DialogueStats from './pages/DialogueStats.vue';
import TerminalView from './views/TerminalView.vue';

const routes = [
  { path: '/', redirect: '/config' },
  { path: '/config', name: 'config-list', component: ConfigList },
  { path: '/workspaces', name: 'workspace-list', component: WorkspaceList },
  { path: '/workspaces/new', name: 'workspace-new', component: WorkspaceDetail },
  { path: '/workspaces/:id', name: 'workspace-detail', component: WorkspaceDetail },
  { path: '/notifications', name: 'notification-settings', component: NotificationSettings },
  { path: '/stats', name: 'token-stats', component: TokenStats },
  { path: '/dashboard', name: 'system-dashboard', component: SystemDashboard },
  { path: '/budgets', name: 'budget-manager', component: BudgetManager },
  { path: '/dialogue', name: 'dialogue-stats', component: DialogueStats },
  { path: '/terminal', name: 'terminal', component: TerminalView }
];

const router = createRouter({
  history: createWebHistory(),
  routes
});

export default router;
