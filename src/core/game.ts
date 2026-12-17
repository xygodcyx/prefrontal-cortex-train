import { inject, onBeforeUnmount, reactive, type InjectionKey } from 'vue'
import type { GameResult, HudItem, Settings } from './types'
import { play, tone, vibrate, type SoundType } from './sound'

/** Play 页面向游戏组件提供的上下文 */
export interface GameHost {
  settings: Settings
  hud(items: HudItem[]): void
  finish(r: GameResult): void
}
export const GAME_HOST: InjectionKey<GameHost> = Symbol('game-host')

/**
 * 游戏组件内使用：提供设置、HUD、结束回调，以及会随组件卸载自动清理的定时器 / 动画循环 / 键盘监听
 */
export function useGame() {
  const host = inject(GAME_HOST)
  if (!host) throw new Error('useGame() 必须在 Play 页面内使用')

  const timers = new Set<number>()
  const loops = new Set<{ id: number }>()
  const cleanups: (() => void)[] = []
  let alive = true

  function dispose() {
    alive = false
    timers.forEach(id => { clearTimeout(id); clearInterval(id) })
    timers.clear()
    loops.forEach(l => cancelAnimationFrame(l.id))
    loops.clear()
    cleanups.splice(0).forEach(f => { try { f() } catch { /* ignore */ } })
  }
  onBeforeUnmount(dispose)

  return {
    settings: host.settings,
    hud: host.hud,
    now: () => performance.now(),
    isAlive: () => alive,
    finish(r: GameResult) {
      if (!alive) return
      dispose()
      host.finish(r)
    },
    after(ms: number, fn: () => void): number {
      const id = window.setTimeout(() => { timers.delete(id); if (alive) fn() }, ms)
      timers.add(id)
      return id
    },
    every(ms: number, fn: () => void): number {
      const id = window.setInterval(() => { if (alive) fn() }, ms)
      timers.add(id)
      return id
    },
    cancel(id: number | null | undefined) {
      if (id == null) return
      clearTimeout(id)
      clearInterval(id)
      timers.delete(id)
    },
    /** 动画循环：fn(dt 秒, 时间戳)，返回 false 停止 */
    loop(fn: (dt: number, t: number) => boolean | void) {
      const handle = { id: 0 }
      let last = performance.now()
      const step = (t: number) => {
        if (!alive) return
        const dt = Math.min(0.05, Math.max(0, (t - last) / 1000))
        last = t
        if (fn(dt, t) === false) { loops.delete(handle); return }
        handle.id = requestAnimationFrame(step)
      }
      handle.id = requestAnimationFrame(step)
      loops.add(handle)
      return handle
    },
    onKey(fn: (e: KeyboardEvent) => void) {
      const f = (e: KeyboardEvent) => { if (alive && !e.repeat) fn(e) }
      window.addEventListener('keydown', f)
      cleanups.push(() => window.removeEventListener('keydown', f))
    },
    onCleanup(fn: () => void) { cleanups.push(fn) },
    sound: (t: SoundType) => play(t),
    tone,
    vibrate,
  }
}
export type GameApi = ReturnType<typeof useGame>

/** ✓ / ✗ 反馈气泡状态，配合 <FeedbackBubble :fb="fb" /> 使用 */
export function useFeedback() {
  const fb = reactive({ n: 0, ok: true, text: '' })
  function show(ok: boolean, text = '') {
    fb.n++
    fb.ok = ok
    fb.text = text
  }
  return { fb, show }
}
export type FeedbackState = ReturnType<typeof useFeedback>['fb']
