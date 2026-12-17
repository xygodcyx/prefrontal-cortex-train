import { reactive } from 'vue'
import type { RecordItem, Settings } from './types'

interface Data {
  records: Record<string, RecordItem[]>
  settings: Record<string, Settings>
  prefs: { sound: boolean }
  /** 已出过的题目 id（按题库命名空间），用于跨局去重 */
  seen: Record<string, string[]>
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
  return {
    records: raw.records || {},
    settings: raw.settings || {},
    prefs: Object.assign({ sound: true }, raw.prefs),
    seen: raw.seen || {},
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

export function addRecord(id: string, rec: RecordItem) {
  const list = (store.records[id] = store.records[id] || [])
  list.push(rec)
  if (list.length > MAX_PER_GAME) list.splice(0, list.length - MAX_PER_GAME)
  save()
}

export const allRecords = (): RecordItem[] => Object.values(store.records).flat()

export function clearRecords() {
  store.records = {}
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
