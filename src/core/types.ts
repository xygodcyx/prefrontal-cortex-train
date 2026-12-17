import type { Component } from 'vue'

export type Better = 'low' | 'high'
export type CatId = 'attention' | 'memory' | 'flex'
export type SettingValue = string | number
export type Settings = Record<string, SettingValue>
export type HudItem = [label: string, value: string | number]

export interface SettingDef {
  key: string
  label: string
  options: [SettingValue, string][]
  def: SettingValue
}

export interface GameResult {
  /** 用于记录与比较的主成绩 */
  score: number
  details?: [string, string][]
  note?: string
}

/** 成绩的比较方向与显示方式 */
export interface ScoreSpec {
  better: Better
  unit: string
  fmt: (s: number) => string
}

export interface GameMeta {
  id: string
  name: string
  tag: string
  cat: CatId
  color: string
  /** 24x24 viewBox 内的 svg 片段 */
  icon: string
  desc: string
  skills: string[]
  rules: string[]
  settings: SettingDef[]
  better: Better
  unit: string
  fmt: (s: number) => string
  countdown: boolean
  component: Component
  /** 不同设置下计分方式不同时使用（例如汉诺塔经典=用时，随机残局=效率） */
  scoreFor?: (s: Settings) => Partial<ScoreSpec>
}

export interface Category {
  id: CatId
  name: string
  desc: string
}

export interface RecordItem {
  /** 时间戳 */
  t: number
  /** 设置组合 key */
  v: string
  /** 成绩 */
  s: number
}
