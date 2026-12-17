/**
 * 本游戏自有等级体系
 * 经验值由训练数据确定性计算，跨设备云同步后自动保持一致：
 *   - 每次完成训练：+20 XP
 *   - 每个训练打卡日：+30 XP
 *   - 每解锁 1 个训练项目：+25 XP
 */
import { games } from '@/games'
import { trainingDays } from './records'
import { store } from './store'

export interface GameLevel {
  level: number
  title: string
  xp: number
  /** 当前等级内已积累的 XP */
  inLevel: number
  /** 升到下一级所需的 XP 跨度 */
  span: number
  /** 进度百分比 0–100 */
  pct: number
  /** 下一级所需总 XP */
  nextXp: number
  /** 累计训练总次数 */
  totalRuns: number
}

const TIERS: [number, string][] = [
  [0, '见习'],
  [100, '专注'],
  [260, '敏锐'],
  [500, '沉稳'],
  [850, '澄明'],
  [1300, '洞见'],
  [1900, '精进'],
  [2700, '掌控'],
  [3700, '笃行'],
  [5000, '大师'],
]
const EXTRA_STEP = 1500

export function totalRunsCount(): number {
  let sum = 0
  for (const g of games) {
    sum += Math.max(store.counts[g.id] || 0, (store.records[g.id] || []).length)
  }
  return sum
}

export function unlockedGamesCount(): number {
  let n = 0
  for (const g of games) {
    if ((store.counts[g.id] || 0) > 0 || (store.records[g.id] || []).length > 0 || Object.keys(store.bests[g.id] || {}).length > 0) {
      n++
    }
  }
  return n
}

export function getGameLevel(): GameLevel {
  const totalRuns = totalRunsCount()
  const days = trainingDays().size
  const unlocked = unlockedGamesCount()
  const xp = totalRuns * 20 + days * 30 + unlocked * 25

  const top = TIERS[TIERS.length - 1]
  if (xp >= top[0]) {
    const extra = Math.floor((xp - top[0]) / EXTRA_STEP)
    const curStart = top[0] + extra * EXTRA_STEP
    const inLevel = xp - curStart
    return {
      level: TIERS.length + extra,
      title: top[1],
      xp,
      inLevel,
      span: EXTRA_STEP,
      pct: Math.min(100, Math.round((inLevel / EXTRA_STEP) * 100)),
      nextXp: curStart + EXTRA_STEP,
      totalRuns,
    }
  }

  let idx = 0
  while (idx + 1 < TIERS.length && xp >= TIERS[idx + 1][0]) idx++
  const curStart = TIERS[idx][0]
  const nextXp = TIERS[idx + 1][0]
  const span = nextXp - curStart
  const inLevel = xp - curStart
  return {
    level: idx + 1,
    title: TIERS[idx][1],
    xp,
    inLevel,
    span,
    pct: Math.min(100, Math.round((inLevel / span) * 100)),
    nextXp,
    totalRuns,
  }
}
