export const rand = (a: number, b: number) => a + Math.random() * (b - a)
/** 闭区间随机整数 */
export const randInt = (a: number, b: number) => Math.floor(a + Math.random() * (b - a + 1))
export const pick = <T>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)]
export function shuffle<T>(arr: readonly T[]): T[] {
  const a = arr.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
export const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i)
export const mean = (arr: number[]) => (arr.length ? arr.reduce((s, x) => s + x, 0) / arr.length : 0)
export const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x))

/** 反应时得分：越快越高，单题满分 100 */
export const rtPoints = (rt: number, fast = 450, slow = 2000) =>
  Math.round(100 * clamp((slow - rt) / (slow - fast), 0.1, 1))

export const fmtMs = (v: number) => (v ? `${Math.round(v)} ms` : '—')
export const fmtPct = (v: number) => `${Math.round(v * 100)}%`

export function tint(hex: string, a: number) {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`
}

/** 重新触发元素上的 CSS 动画类（元素需只使用静态 class） */
export function flash(el: Element | null | undefined, cls: string) {
  if (!el) return
  el.classList.remove(cls)
  void (el as HTMLElement).offsetWidth
  el.classList.add(cls)
}

export const dayKey = (t: number | Date) => {
  const d = new Date(t)
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`
}
