import { createApp } from 'vue';
import App from './App.vue';
import router from './router/index.js';
import { BRAND_NAME } from './stores/settings.js';
import './assets/main.css';

document.title = `${BRAND_NAME} — Brownies Crispy Dalam Kemasan`;

createApp(App).use(router).mount('#app');
