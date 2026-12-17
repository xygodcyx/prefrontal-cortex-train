/**
 * B站用户资料（头像、昵称、主站账号等级 0–6）
 * 按 SDK 规范：首次调用需由用户手势触发（平台会弹出数据确认框）；
 * 授权后将展示资料缓存在本地与云存储（不含 toyOpenId），更新版本或换设备后始终自动显示，并在后台静默刷新。
 */
import { reactive, watch } from 'vue'
import { scheduleFlush } from './cloud'
import { save, store } from './store'
import { errType, fixUrl, getToy, supports, toyErrorText } from './toy'

export const profile = reactive({
  loaded: !!store.profile,
  loading: false,
  avatar: fixUrl(store.profile?.avatar || ''),
  nickname: store.profile?.nickname || '',
  /** B站主站等级 0–6；undefined 表示未返回 */
  level: store.profile?.level as number | undefined,
  error: '',
})

// 云端同步还原 store.profile 后自动同步到展示状态
watch(
  () => store.profile,
  cached => {
    if (!cached) {
      profile.loaded = false
      profile.avatar = ''
      profile.nickname = ''
      profile.level = undefined
      return
    }
    profile.avatar = fixUrl(cached.avatar || '')
    profile.nickname = cached.nickname
    profile.level = typeof cached.level === 'number' ? cached.level : undefined
    profile.loaded = true
  },
)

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

let refreshedThisSession = false

async function fetchProfile(silent: boolean) {
  const toy = getToy()
  if (!toy || profile.loading) return
  profile.loading = true
  if (!silent) profile.error = ''
  try {
    const res = await toy.getUserProfile()
    const avatar = fixUrl(res.avatar || '')
    const nickname = res.nickname || '哔哩哔哩用户'
    const level = typeof res.level === 'number' ? res.level : undefined
    store.profile = { avatar, nickname, level }
    store.prefs.profileAuto = true
    save()
    profile.avatar = avatar
    profile.nickname = nickname
    profile.level = level
    profile.loaded = true
    profile.error = ''
    refreshedThisSession = true
    // 立即同步到云存储，更新版本或换设备后自动恢复，无需重新授权点击
    scheduleFlush(400)
  } catch (e) {
    if (silent) {
      const t = errType(e)
      // 仅在确认未登录或授权被撤销时清除缓存；临时网络抖动/预览态不清除已缓存资料
      if (t === 'user_denied' || t === 'not_logged_in') {
        store.profile = null
        store.prefs.profileAuto = false
        save()
      }
    } else {
      profile.error = toyErrorText(e)
    }
  } finally {
    profile.loading = false
  }
}

/** 启动 / 云同步后调用：已授权过资料时静默刷新一次最新头像、昵称与等级 */
export async function initProfile() {
  if (refreshedThisSession || !getToy() || !store.prefs.profileAuto) return
  if (!(await supports('getUserProfile'))) return
  await fetchProfile(true)
}

/** 由用户点击按钮触发：拉起平台数据确认并获取头像、昵称与 B站等级 */
export async function requestProfile() {
  await fetchProfile(false)
}
