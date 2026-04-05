import { createApp } from 'vue';
import App from './App.vue';
import router from './router.js';
import './style.css';
import './styles/themes/index.css';

const app = createApp(App);
app.use(router);
app.mount('#app');