import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
import './styles/main.css'
import '@/composables/useTypography'
createApp(App).use(router).mount('#app')
