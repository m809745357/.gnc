// web/client/src/router.js
import { createRouter, createWebHistory } from 'vue-router';
import ConfigList from './components/ConfigList.vue';
import WorkspaceList from './components/WorkspaceList.vue';
import WorkspaceDetail from './components/WorkspaceDetail.vue';
import NotificationSettings from './views/NotificationSettings.vue';

const routes = [
  { path: '/', name: 'config-list', component: ConfigList },
  { path: '/workspaces', name: 'workspace-list', component: WorkspaceList },
  { path: '/workspaces/new', name: 'workspace-new', component: WorkspaceDetail },
  { path: '/workspaces/:id', name: 'workspace-detail', component: WorkspaceDetail },
  { path: '/notifications', name: 'notification-settings', component: NotificationSettings }
];

const router = createRouter({
  history: createWebHistory(),
  routes
});

export default router;