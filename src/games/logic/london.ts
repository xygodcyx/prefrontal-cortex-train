/**
 * 伦敦塔逻辑：状态空间搜索、按难度生成题库、颜色无关去重
 * 状态表示：state[p] 为第 p 根柱子上的球（自底向上），球用 0..B-1 编号
 */
import { pick, shuffle } from '@/core/utils'

export type LState = number[][]

export interface Level {
  caps: number[]
  balls: number
  /** 最少步数范围（闭区间） */
  range: [number, number]
}

export const LEVELS: Record<string, Level> = {
  easy: { caps: [3, 2, 1], balls: 3, range: [2, 3] },
  mid: { caps: [3, 2, 1], balls: 3, range: [4, 5] },
  hard: { caps: [3, 2, 1], balls: 3, range: [6, 8] },
  // 专家：4 个球，三根柱子容量 4 / 3 / 2，最少步数可达 10 步
  expert: { caps: [4, 3, 2], balls: 4, range: [7, 10] },
}

export const BALL_COLORS = ['#ff5a5f', '#22c55e', '#3b82f6', '#ffd43b']

export const stateKey = (s: LState) => s.map(p => p.join('')).join('|')
export const cloneState = (s: LState): LState => s.map(p => p.slice())

export function neighbors(s: LState, caps: number[]): LState[] {
  const out: LState[] = []
  for (let a = 0; a < s.length; a++) {
    if (!s[a].length) continue
    for (let b = 0; b < s.length; b++) {
      if (a === b || s[b].length >= caps[b]) continue
      const t = cloneState(s)
      t[b].push(t[a].pop()!)
      out.push(t)
    }
  }
  return out
}

/** BFS：从 from 出发到所有可达状态的最少步数 */
export function bfs(from: LState, caps: number[]) {
  const dist = new Map<string, number>([[stateKey(from), 0]])
  const states: LState[] = [from]
  for (let i = 0; i < states.length; i++) {
    const s = states[i]
    const d = dist.get(stateKey(s))!
    for (const t of neighbors(s, caps)) {
      const k = stateKey(t)
      if (!dist.has(k)) {
        dist.set(k, d + 1)
        states.push(t)
      }
    }
  }
  return { dist, states }
}

/** 规范形式：按「柱子从左到右、自底向上」的阅读顺序，球恰好是 0,1,2… */
const isCanonical = (s: LState) => s.flat().every((b, i) => b === i)

export interface Puzzle {
  /** 与颜色无关的题目 id */
  id: string
  start: LState
  goal: LState
  min: number
}

/**
 * 生成某难度的完整题库（已按颜色等价去重）。
 * 任意一道题，把起点的球按阅读顺序重新编号后都唯一对应一个“规范起点”，
 * 因此只需从规范起点出发搜索，即可得到互不等价的全部题目。
 */
export function buildPool(level: Level): Puzzle[] {
  const init: LState = level.caps.map((_, i) => (i === 0 ? Array.from({ length: level.balls }, (_, k) => k) : []))
  const all = bfs(init, level.caps).states
  const [lo, hi] = level.range
  const pool: Puzzle[] = []
  for (const start of all.filter(isCanonical)) {
    const { dist, states } = bfs(start, level.caps)
    for (const goal of states) {
      const d = dist.get(stateKey(goal))!
      if (d >= lo && d <= hi) pool.push({ id: `${stateKey(start)}>${stateKey(goal)}`, start, goal, min: d })
    }
  }
  return pool
}

const poolCache = new Map<string, Puzzle[]>()
export function getPool(levelId: string): Puzzle[] {
  if (!poolCache.has(levelId)) poolCache.set(levelId, buildPool(LEVELS[levelId]))
  return poolCache.get(levelId)!
}

const permute = (s: LState, perm: number[]): LState => s.map(p => p.map(b => perm[b]))

/**
 * 抽一道没做过的题，并随机换一种配色呈现。
 * 若题库已全部做过，则返回 cycled = true，由调用方开启新一轮。
 */
export function pickPuzzle(pool: Puzzle[], seen: Set<string>) {
  const unseen = pool.filter(p => !seen.has(p.id))
  const cycled = unseen.length === 0
  const p = pick(cycled ? pool : unseen)
  const balls = p.start.flat().length
  const perm = shuffle(Array.from({ length: balls }, (_, i) => i))
  return { puzzle: { ...p, start: permute(p.start, perm), goal: permute(p.goal, perm) }, cycled }
}
