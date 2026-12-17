/**
 * 云存储同步：把训练记录、最佳成绩、训练日期、设置、伦敦塔已做题目同步到「B站账号 + 本 Toy」
 *
 * 平台限制：单 Toy 最多 128 个 key，value ≤ 1024 字节；有频率限制。
 * 做法：启动时一次 getCloudStorage() 拉全部并合并；之后只在一局结束 / 页面隐藏时，
 * 把有变化的 key 合并成一次 setCloudStorage() 写入，限流时指数退避。
 *
 * key 布局（约 17 个）：
 *   g_<gameId>     {"b":{vk:best},"h":[[t36,vkIndex,score],...]}  最近记录按体积裁剪
 *   days           训练日（距 2020-01-01 的天数，36 进制，逗号分隔），保留最近部分
 *   set            各游戏的设置
 *   s_<ns>         伦敦塔已出题目：题库下标位图（base64）
 */
import { reactive } from 'vue'
import { games, gameById } from '@/games'
import { getPool } from '@/games/logic/london'
import { scoreSpec } from './records'
import { mergeBest, save, store } from './store'
import type { RecordItem, Settings } from './types'
import { errType, getToy, isPreview, supports, withBackoff } from './toy'

const LIMIT = 1000 // 预留余量，平台上限 1024 字节
const bytes = (s: string) => new TextEncoder().encode(s).length

export const cloud = reactive({
  /** 当前环境支持云存储且已登录 */
  enabled: false,
  /** 正在同步 */
  busy: false,
  lastSync: 0,
  /** 'not_logged_in' | 'error' | '' */
  problem: '',
})

/* ---------------- 编解码 ---------------- */

const EPOCH = new Date(2020, 0, 1).getTime()
const dayNum = (dk: string) => {
  const [y, m, d] = dk.split('-').map(Number)
  return Math.round((new Date(y, m - 1, d).getTime() - EPOCH) / 86400000)
}
const numDay = (n: number) => {
  const d = new Date(EPOCH + n * 86400000)
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`
}

function encodeGame(id: string): string | null {
  const b = store.bests[id]
  const recs = store.records[id] || []
  const c = Math.max(store.counts[id] || 0, recs.length)
  if (!b && !recs.length && !c) return null
  const best: Record<string, number> = { ...(b || {}) }
  const vks = Object.keys(best)
  // 记录的设置组合都应在 best 里；以防万一补上
  for (const r of recs) if (!(r.v in best)) { best[r.v] = r.s; vks.push(r.v) }
  const h = recs.map(r => [Math.floor(r.t / 1000).toString(36), vks.indexOf(r.v), r.s] as [string, number, number])
  // 从最近的记录往前取，直到体积超限
  let lo = 0
  let json = JSON.stringify({ b: best, c, h })
  while (bytes(json) > LIMIT && lo < h.length) {
    lo += Math.max(1, Math.ceil((h.length - lo) / 8))
    json = JSON.stringify({ b: best, c, h: h.slice(lo) })
  }
  return bytes(json) > LIMIT ? JSON.stringify({ b: best, c, h: [] }) : json
}

function mergeGame(id: string, raw: string) {
  const g = gameById[id]
  if (!g) return
  let data: { b?: Record<string, number>; c?: number; h?: [string, number, number][] }
  try { data = JSON.parse(raw) } catch { return }
  const best = data.b || {}
  const vks = Object.keys(best)
  for (const vk of vks) mergeBest(id, vk, best[vk], scoreSpec(g, vk).better)
  const list = (store.records[id] = store.records[id] || [])
  const have = new Set(list.map(r => `${Math.floor(r.t / 1000)}|${r.v}`))
  for (const [t36, vi, s] of data.h || []) {
    const t = parseInt(t36, 36)
    const v = vks[vi]
    if (v == null || !Number.isFinite(t) || have.has(`${t}|${v}`)) continue
    list.push({ t: t * 1000, v, s } satisfies RecordItem)
  }
  list.sort((a, b) => a.t - b.t)
  store.counts[id] = Math.max(store.counts[id] || 0, data.c || 0, list.length)
}

function encodeDays(): string {
  const nums = [...new Set(store.days.map(dayNum))].sort((a, b) => b - a) // 新 → 旧
  let out = ''
  for (const n of nums) {
    const next = out ? `${out},${n.toString(36)}` : n.toString(36)
    if (bytes(next) > LIMIT) break
    out = next
  }
  return out
}

function mergeDays(raw: string) {
  const set = new Set(store.days)
  for (const p of raw.split(',')) {
    const n = parseInt(p, 36)
    if (Number.isFinite(n)) set.add(numDay(n))
  }
  store.days = [...set]
}

function mergeSettings(raw: string) {
  let data: Record<string, Settings>
  try { data = JSON.parse(raw) } catch { return }
  for (const [id, s] of Object.entries(data)) {
    if (gameById[id] && !store.settings[id]) store.settings[id] = s
  }
}

function encodeProfile(): string | null {
  if (!store.prefs.profileAuto || !store.profile) return null
  const p: { a: string; n: string; l?: number } = { a: store.profile.avatar, n: store.profile.nickname }
  if (typeof store.profile.level === 'number') p.l = store.profile.level
  const raw = JSON.stringify(p)
  return bytes(raw) <= LIMIT ? raw : null
}

function mergeProfile(raw: string) {
  let d: { a?: string; n?: string; l?: number }
  try { d = JSON.parse(raw) } catch { return }
  if (typeof d.n !== 'string' || !d.n) return
  store.prefs.profileAuto = true
  if (!store.profile) {
    store.profile = { avatar: d.a || '', nickname: d.n, level: typeof d.l === 'number' ? d.l : undefined }
  }
}

/* 伦敦塔已出题目：位图 */
const seenKey = (ns: string) => 's_' + ns.replace(/[^A-Za-z0-9_-]/g, '-')
const SEEN_NS = ['easy', 'mid', 'hard', 'expert'].map(l => `london:${l}`)

function encodeSeen(ns: string): string | null {
  const ids = store.seen[ns]
  if (!ids?.length) return null
  const pool = getPool(ns.split(':')[1])
  const bits = new Uint8Array(Math.ceil(pool.length / 8))
  const index = new Map(pool.map((p, i) => [p.id, i]))
  for (const id of ids) {
    const i = index.get(id)
    if (i != null) bits[i >> 3] |= 1 << (i & 7)
  }
  return btoa(String.fromCharCode(...bits))
}

function mergeSeen(ns: string, raw: string) {
  const pool = getPool(ns.split(':')[1])
  let bin: string
  try { bin = atob(raw) } catch { return }
  const set = new Set(store.seen[ns] || [])
  for (let i = 0; i < pool.length; i++) {
    if ((bin.charCodeAt(i >> 3) >> (i & 7)) & 1) set.add(pool[i].id)
  }
  // 云端合并后已覆盖整个题库：说明另一台设备已开启新一轮，这里跟着重置
  store.seen[ns] = set.size >= pool.length ? [] : [...set]
}

/** 生成全部应同步的 key → value */
function snapshot(): Record<string, string> {
  const out: Record<string, string> = {}
  for (const g of games) {
    const v = encodeGame(g.id)
    if (v) out[`g_${g.id}`] = v
  }
  const days = encodeDays()
  if (days) out.days = days
  const set = JSON.stringify(store.settings)
  if (set !== '{}' && bytes(set) <= LIMIT) out.set = set
  const prof = encodeProfile()
  if (prof) out.prof = prof
  for (const ns of SEEN_NS) {
    const v = encodeSeen(ns)
    if (v) out[seenKey(ns)] = v
  }
  return out
}

/* ---------------- 同步流程 ---------------- */

/** 上次成功写入（或拉取）时的云端内容，用于只写变化的 key */
let remote: Record<string, string> = {}
let flushTimer = 0

export async function initCloud() {
  const toy = getToy()
  if (!toy) return
  if (isPreview()) {
    cloud.problem = 'preview'
    return
  }
  if (!(await supports('getCloudStorage'))) return
  cloud.busy = true
  try {
    const data = await withBackoff(() => toy.getCloudStorage())
    remote = { ...data }
    for (const [k, v] of Object.entries(data)) {
      if (k.startsWith('g_')) mergeGame(k.slice(2), v)
      else if (k === 'days') mergeDays(v)
      else if (k === 'set') mergeSettings(v)
      else if (k === 'prof') mergeProfile(v)
    }
    for (const ns of SEEN_NS) if (data[seenKey(ns)]) mergeSeen(ns, data[seenKey(ns)])
    save()
    cloud.enabled = true
    cloud.problem = ''
    cloud.lastSync = Date.now()
    // 本地有云端没有的数据（例如首次接入时的历史记录）：补传一次
    scheduleFlush(3000)
  } catch (e) {
    cloud.problem = errType(e) === 'not_logged_in' ? 'not_logged_in' : 'error'
  } finally {
    cloud.busy = false
  }

  // 页面隐藏 / 关闭时尽力落盘
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void flush()
  })
  if (await supports('onPageClose')) {
    try { toy.onPageClose(() => void flush()) } catch { /* ignore */ }
  }
}

/** 一局结束后调用：稍后合并写入 */
export function scheduleFlush(delay = 1500) {
  if (!cloud.enabled) return
  clearTimeout(flushTimer)
  flushTimer = window.setTimeout(() => void flush(), delay)
}

export async function flush() {
  const toy = getToy()
  if (!toy || !cloud.enabled) return
  clearTimeout(flushTimer)
  const snap = snapshot()
  const changed: Record<string, string> = {}
  for (const [k, v] of Object.entries(snap)) if (remote[k] !== v) changed[k] = v
  if (!Object.keys(changed).length) return
  cloud.busy = true
  try {
    await withBackoff(() => toy.setCloudStorage(changed))
    Object.assign(remote, changed)
    cloud.lastSync = Date.now()
    cloud.problem = ''
  } catch (e) {
    cloud.problem = errType(e) === 'not_logged_in' ? 'not_logged_in' : 'error'
  } finally {
    cloud.busy = false
  }
}

/** 清除本地记录时同步清掉云端记录 */
export async function clearCloudRecords() {
  const toy = getToy()
  if (!toy || !cloud.enabled) return
  const keys = Object.keys(remote).filter(k => k.startsWith('g_') || k === 'days')
  if (!keys.length) return
  try {
    await withBackoff(() => toy.removeCloudStorage(keys))
    for (const k of keys) delete remote[k]
  } catch {
    /* 下次写入会以本地为准覆盖 */
  }
}
