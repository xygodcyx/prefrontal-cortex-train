import type { GameMeta, RecordItem, ScoreSpec, Settings } from './types'
import { allRecords, getRecords, save, store } from './store'
import { dayKey } from './utils'

export function getSettings(g: GameMeta): Settings {
  const saved = store.settings[g.id] || {}
  const s: Settings = {}
  for (const o of g.settings) {
    const v = saved[o.key]
    s[o.key] = o.options.some(([ov]) => String(ov) === String(v)) ? v : o.def
  }
  return s
}

export function saveSettings(g: GameMeta, s: Settings) {
  store.settings[g.id] = { ...s }
  save()
}

export const variantKey = (g: GameMeta, s: Settings) => g.settings.map(o => s[o.key]).join('|')

/** 由设置组合 key 还原设置（缺失项使用默认值） */
export function settingsFromKey(g: GameMeta, vk: string): Settings {
  const vals = vk.split('|')
  const s: Settings = {}
  g.settings.forEach((o, i) => {
    const opt = o.options.find(([ov]) => String(ov) === vals[i])
    s[o.key] = opt ? opt[0] : o.def
  })
  return s
}

export function labelFromKey(g: GameMeta, vk: string) {
  const vals = vk.split('|')
  return g.settings
    .map((o, i) => o.options.find(([ov]) => String(ov) === vals[i])?.[1] ?? vals[i] ?? '')
    .filter(Boolean)
    .join(' · ')
}

export const variantLabel = (g: GameMeta, s: Settings) => labelFromKey(g, variantKey(g, s))

/** 某个设置组合下的计分方式 */
export function scoreSpec(g: GameMeta, s: Settings | string): ScoreSpec {
  const settings = typeof s === 'string' ? settingsFromKey(g, s) : s
  return { better: g.better, unit: g.unit, fmt: g.fmt, ...g.scoreFor?.(settings) }
}

/**
 * 计算最佳成绩；recs 需为同一设置组合下的记录。
 * 同时参考持久化的最佳成绩（旧记录被裁剪、或来自云端同步）。
 */
export function bestOf(g: GameMeta, recs: RecordItem[], vk = recs[0]?.v): number | null {
  if (vk == null) return null
  const vals = recs.map(r => r.s)
  const saved = store.bests[g.id]?.[vk]
  if (saved != null) vals.push(saved)
  if (!vals.length) return null
  return scoreSpec(g, vk).better === 'low' ? Math.min(...vals) : Math.max(...vals)
}

export function fmtScore(g: GameMeta, s: number | null, vk: string) {
  if (s == null) return '—'
  const sp = scoreSpec(g, vk)
  return sp.fmt(s) + (sp.unit ? ` ${sp.unit}` : '')
}

export const variantRecords = (g: GameMeta, vk: string) => getRecords(g.id).filter(r => r.v === vk)

/** 最近一次使用的设置组合下的记录 */
export function lastVariantRecords(g: GameMeta) {
  const recs = getRecords(g.id)
  if (!recs.length) return { vk: '', recs: [] as RecordItem[] }
  const vk = recs[recs.length - 1].v
  return { vk, recs: recs.filter(r => r.v === vk) }
}

export const trainingDays = () => new Set([...store.days, ...allRecords().map(r => dayKey(r.t))])

export function streak() {
  const days = trainingDays()
  const d = new Date()
  if (!days.has(dayKey(d))) d.setDate(d.getDate() - 1)
  let n = 0
  while (days.has(dayKey(d))) {
    n++
    d.setDate(d.getDate() - 1)
  }
  return n
}

export const playedToday = (id: string) => {
  const today = dayKey(Date.now())
  return getRecords(id).some(r => dayKey(r.t) === today)
}
