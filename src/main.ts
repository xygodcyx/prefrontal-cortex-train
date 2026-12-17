import { createApp } from 'vue'
import App from './App.vue'
import { deepLinkTarget, router } from './router'
import { initSafeArea } from './core/toy'
import { initCloud } from './core/cloud'
import { initProfile } from './core/profile'
import './styles/main.css'

// 分享链接 index.html?g=<训练id> → 直接进入该训练
const target = deepLinkTarget()
if (target) void router.replace(target)

createApp(App).use(router).mount('#app')

// B站 Toy 环境：安全区适配 + 云端同步 + 已授权资料复用（云端还原 prof 后也自动静默刷新一次）
void initSafeArea()
void initProfile()
void initCloud().then(() => initProfile())

// 阻止 iOS Safari 双指缩放
document.addEventListener('gesturestart', e => e.preventDefault())
