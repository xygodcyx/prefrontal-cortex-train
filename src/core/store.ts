import { reactive } from 'vue'
import type { Better, RecordItem, Settings } from './types'
import { dayKey } from './utils'

export interface CachedProfile {
  avatar: string
  nickname: string
  level?: number
}

interface Data {
  records: Record<string, RecordItem[]>
  settings: Record<string, Settings>
  prefs: { sound: boolean; rankAuto: boolean; rankDeclined: boolean; profileAuto: boolean; daysSubmitted: number }
  /** 已授权的 B站展示资料（仅头像/昵称/等级，不含 toyOpenId），跨刷新/版本更新/多设备复用 */
  profile: CachedProfile | null
  /** 已出过的题目 id（按题库命名空间），用于跨局去重 */
  seen: Record<string, string[]>
  /** 各游戏各设置组合的历史最佳（记录被裁剪后依然保留） */
  bests: Record<string, Record<string, number>>
  /** 各游戏累计训练次数（记录被裁剪后依然保留） */
  counts: Record<string, number>
  /** 训练过的日期（dayKey），用于连续天数 */
  days: string[]
}

const KEY = 'pfc-train-v1'
const MAX_PER_GAME = 300

function load(): Data {
  let raw: Partial<Data> = {}
  try {
    raw = JSON.parse(localStorage.getItem(KEY) || '{}') || {}
  } catch {
    raw = {}
  }
  const recs = raw.records || {}
  const counts: Record<string, number> = { ...(raw.counts || {}) }
  for (const [id, list] of Object.entries(recs)) {
    counts[id] = Math.max(counts[id] || 0, list.length)
  }
  return {
    records: recs,
    settings: raw.settings || {},
    prefs: Object.assign({ sound: true, rankAuto: false, rankDeclined: false, profileAuto: false, daysSubmitted: 0 }, raw.prefs),
    profile: raw.profile && typeof raw.profile.nickname === 'string' ? raw.profile : null,
    seen: raw.seen || {},
    bests: raw.bests || {},
    counts,
    // 旧数据没有 days 字段时从记录中推导
    days: raw.days || [...new Set(Object.values(recs).flat().map(r => dayKey(r.t)))],
  }
}

export const store = reactive<Data>(load())

export function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(store))
  } catch {
    /* 存储不可用时忽略 */
  }
}

export const getRecords = (id: string): RecordItem[] => store.records[id] || []

export function addRecord(id: string, rec: RecordItem, better: Better) {
  const list = (store.records[id] = store.records[id] || [])
  list.push(rec)
  if (list.length > MAX_PER_GAME) list.splice(0, list.length - MAX_PER_GAME)
  store.counts[id] = Math.max((store.counts[id] || 0) + 1, list.length)
  mergeBest(id, rec.v, rec.s, better)
  const dk = dayKey(rec.t)
  if (!store.days.includes(dk)) store.days.push(dk)
  save()
}

/** 合并一条最佳成绩（不保存） */
export function mergeBest(id: string, vk: string, s: number, better: Better) {
  const m = (store.bests[id] = store.bests[id] || {})
  const cur = m[vk]
  if (cur == null || (better === 'low' ? s < cur : s > cur)) m[vk] = s
}

export const allRecords = (): RecordItem[] => Object.values(store.records).flat()

export function clearRecords() {
  store.records = {}
  store.bests = {}
  store.counts = {}
  store.days = []
  save()
}

export function toggleSound() {
  store.prefs.sound = !store.prefs.sound
  save()
}

/* ---------- 题目去重 ---------- */
export const getSeen = (ns: string) => new Set(store.seen[ns] || [])

export function markSeen(ns: string, id: string) {
  const list = (store.seen[ns] = store.seen[ns] || [])
  if (!list.includes(id)) list.push(id)
  save()
}

export function resetSeen(ns: string) {
  store.seen[ns] = []
  save()
}
