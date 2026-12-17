/**
 * B站 Toy JS SDK 封装
 * SDK 由 index.html 中的 toy-sdk.js 注入 window.toy；不在 Toy 环境（本地开发 / 直接打开 HTML）时为空，
 * 所有调用都要做降级处理。
 */

export type RankPeriod = 'all' | 'month' | 'week' | 'day'

export interface RankItem {
  rank: number
  score: number
  nickname: string
  avatar: string
}

export interface SafeArea {
  top: number
  right: number
  bottom: number
  left: number
}

export interface ContainerState {
  deviceType: 'phone' | 'tablet' | 'desktop' | 'unknown'
  viewport: { width: number; height: number }
  safeArea: SafeArea
  orientation: 'portrait' | 'landscape'
  immersive: boolean
  changedFields: string[]
}

export interface UserProfile {
  avatar: string
  nickname: string
  level?: number
  toyOpenId?: string
}

export interface ToySDK {
  isSupport(ability: string): Promise<boolean>
  getUserProfile(): Promise<UserProfile>
  share(req: { path: string }): Promise<void>
  getQrCode(req?: { path?: string; size?: number }): Promise<{ base64: string; url: string }>
  sharePicture(req: { url?: string; base64Data?: string }): Promise<void>
  saveImageToAlbum(req: { url?: string; base64Data?: string; hintMsg?: string }): Promise<{ localPath: string }>
  saveMediaToAlbum?(req: {
    type: 'image' | 'video'
    url?: string
    base64Data?: string
    blob?: Blob
    mimeType?: string
    fileName?: string
    hintMsg?: string
  }): Promise<{ localPath: string }>
  getCloudStorage(keys?: string[]): Promise<Record<string, string>>
  setCloudStorage(items: Record<string, string>): Promise<void>
  removeCloudStorage(keys: string[]): Promise<void>
  submitScore(req: { board?: number; score: number }): Promise<{ score: number }>
  getRankList(req?: { board?: number; period?: RankPeriod; limit?: number }): Promise<RankItem[]>
  getRankInfo(req?: { board?: number; period?: RankPeriod; limit?: number }): Promise<{ total: number; list: RankItem[] }>
  getMyRank(req?: { board?: number; period?: RankPeriod }): Promise<{ ranked: boolean; rank: number; score: number }>
  getContainerState(): Promise<ContainerState>
  onContainerChange(listener: (s: ContainerState) => void): () => void
  onPageClose(listener: () => void): () => void
}

declare global {
  interface Window {
    toy?: ToySDK
  }
}

export interface ToyError {
  type?: string
  code?: number
  message?: string
}

export const getToy = (): ToySDK | null => window.toy ?? null

/** 是否在哔哩哔哩 App 内（与 toy-sdk.js 判定一致） */
export const isBiliApp = () => /BiliApp/i.test(navigator.userAgent)

/** 是否处于 Toy 创作者预览页（/toy/preview/...）：预览页禁止写入，且新建预览尚无正式 toy_id */
export const isPreview = () => /^\/toy\/preview(?:\/|$)/.test(location.pathname)

const supportCache = new Map<string, boolean>()

/** 能力探测（仅缓存 true，避免 JSBridge 尚未就绪时把 false 锁死）；无 SDK 时恒为 false */
export async function supports(ability: string): Promise<boolean> {
  const toy = getToy()
  if (!toy) return false
  if (supportCache.get(ability)) return true
  try {
    const ok = Boolean(await toy.isSupport(ability))
    if (ok) supportCache.set(ability, true)
    return ok
  } catch {
    return false
  }
}

export const errType = (e: unknown) => (e as ToyError | undefined)?.type
export const isRateLimited = (e: unknown) => (e as ToyError | undefined)?.code === 307044

/** 把 SDK 错误转换成给用户看的提示 */
export function toyErrorText(e: unknown): string {
  if (isRateLimited(e)) return '请求太频繁，请稍后再试'
  if (isPreview()) return '预览模式暂不支持，正式发布后生效'
  switch (errType(e)) {
    case 'not_logged_in': return '登录哔哩哔哩后才能使用'
    case 'user_denied': return '你取消了授权'
    case 'unsupported': return '当前环境不支持，请在哔哩哔哩 App 中打开'
    case 'invalid_param': return '参数错误'
    default: {
      const code = (e as ToyError | undefined)?.code
      return code ? `网络异常（${code}），请稍后再试` : '网络异常，请稍后再试'
    }
  }
}

/** 指数退避重试（仅针对限流 307044） */
export async function withBackoff<T>(fn: () => Promise<T>, tries = 3, base = 2000): Promise<T> {
  for (let i = 0; ; i++) {
    try {
      return await fn()
    } catch (e) {
      if (!isRateLimited(e) || i >= tries - 1) throw e
      await new Promise(r => setTimeout(r, base * 2 ** i + Math.random() * 500))
    }
  }
}

/** B站头像地址可能是 //p0.hdslb.com/...，补全协议 */
export const fixUrl = (u: string) => (u && u.startsWith('//') ? 'https:' + u : u)

/**
 * App 内 Toy 为全屏展示：用 SDK 返回的 safeArea 覆盖 CSS 的 env(safe-area-inset-*)
 */
export async function initSafeArea() {
  const toy = getToy()
  if (!toy || !(await supports('onContainerChange'))) return
  const apply = (s: ContainerState) => {
    const root = document.documentElement.style
    root.setProperty('--sat', `${s.safeArea.top}px`)
    root.setProperty('--sab', `${s.safeArea.bottom}px`)
    root.setProperty('--sal', `${s.safeArea.left}px`)
    root.setProperty('--sar', `${s.safeArea.right}px`)
  }
  try {
    toy.onContainerChange(apply)
  } catch {
    /* 旧客户端不支持时保持 CSS 默认 */
  }
}
