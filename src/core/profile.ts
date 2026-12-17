/**
 * B站用户资料（头像、昵称、主站账号等级 0–6）
 * 按 SDK 规范：首次调用需由用户手势触发（平台会弹出数据确认框）；
 * 已授权后下次进入静默复用，不再弹窗。
 */
import { reactive } from 'vue'
import { save, store } from './store'
import { fixUrl, getToy, supports, toyErrorText } from './toy'

export const profile = reactive({
  loaded: false,
  loading: false,
  avatar: '',
  nickname: '',
  /** B站主站等级 0–6；undefined 表示未返回 */
  level: undefined as number | undefined,
  error: '',
})

/** B站等级颜色与文字色（经典 0–6 级配色） */
export const BILI_LEVELS: Record<number, { bg: string; fg: string }> = {
  0: { bg: '#d4d4d8', fg: '#141414' },
  1: { bg: '#d4d4d8', fg: '#141414' },
  2: { bg: '#86efac', fg: '#141414' },
  3: { bg: '#7dd3fc', fg: '#141414' },
  4: { bg: '#fdba74', fg: '#141414' },
  5: { bg: '#fb923c', fg: '#141414' },
  6: { bg: '#ef4444', fg: '#ffffff' },
}

export function biliLevelStyle(lv: number) {
  return BILI_LEVELS[Math.max(0, Math.min(6, Math.floor(lv)))] || BILI_LEVELS[0]
}

async function fetchProfile(silent: boolean) {
  const toy = getToy()
  if (!toy || profile.loading) return
  profile.loading = true
  if (!silent) profile.error = ''
  try {
    const res = await toy.getUserProfile()
    profile.avatar = fixUrl(res.avatar || '')
    profile.nickname = res.nickname || '哔哩哔哩用户'
    profile.level = typeof res.level === 'number' ? res.level : undefined
    profile.loaded = true
    profile.error = ''
    if (!store.prefs.profileAuto) {
      store.prefs.profileAuto = true
      save()
    }
  } catch (e) {
    if (silent) {
      // 静默加载失败（例如授权过期或退出登录）：静默退回手动按钮，不打扰用户
      store.prefs.profileAuto = false
      save()
    } else {
      profile.error = toyErrorText(e)
    }
  } finally {
    profile.loading = false
  }
}

/** 启动时调用：仅在用户已授权过资料时静默读取 */
export async function initProfile() {
  if (!getToy() || !store.prefs.profileAuto) return
  if (!(await supports('getUserProfile'))) return
  await fetchProfile(true)
}

/** 由用户点击按钮触发：拉起平台数据确认并获取头像、昵称与 B站等级 */
export async function requestProfile() {
  await fetchProfile(false)
}
