import { createApp } from 'vue'
import App from './App.vue'
import { router } from './router'
import './styles/main.css'

createApp(App).use(router).mount('#app')

// 阻止 iOS Safari 双指缩放
document.addEventListener('gesturestart', e => e.preventDefault())
