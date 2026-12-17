import { createRouter, createWebHashHistory, type RouteLocationNormalized } from 'vue-router'
import Home from './views/Home.vue'
import Intro from './views/Intro.vue'
import Play from './views/Play.vue'
import Stats from './views/Stats.vue'
import Rank from './views/Rank.vue'
import { gameById } from './games'

const gameExists = (to: RouteLocationNormalized) => (gameById[String(to.params.id)] ? true : '/')

// 使用 hash 路由：打包成单 HTML 文件后，直接用 file:// 打开也能正常跳转
export const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', component: Home },
    { path: '/g/:id', component: Intro, props: true, beforeEnter: gameExists },
    { path: '/g/:id/play', component: Play, props: true, beforeEnter: gameExists },
    { path: '/stats', component: Stats },
    { path: '/rank', component: Rank },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
  scrollBehavior: () => ({ top: 0 }),
})

/** 有应用内历史时后退，否则替换到 fallback（例如直接打开了深层链接） */
export function goBack(fallback: string) {
  if (window.history.state?.back) router.back()
  else router.replace(fallback)
}

/**
 * 分享链接 / 二维码使用 index.html?g=<训练id>（Toy 的 share 只接受相对路径 + query），
 * 启动时如果没有 hash 路由，就跳到对应训练的介绍页。
 */
export function deepLinkTarget(): string | null {
  const g = new URLSearchParams(location.search).get('g')
  const hasRoute = location.hash.replace(/^#\/?/, '') !== ''
  return g && gameById[g] && !hasRoute ? `/g/${g}` : null
}
