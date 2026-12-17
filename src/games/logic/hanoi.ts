/**
 * 汉诺塔逻辑
 * 状态表示：pegs[p] 为第 p 根柱子上的圆盘（自底向上），数字越大圆盘越大（1 最小）
 */
import { randInt, range } from '@/core/utils'

export type HanoiPegs = number[][]

/** pos[k] = 圆盘 k 所在柱子（下标 1..n，0 位不用） */
export function pegsToPos(pegs: HanoiPegs, n: number): number[] {
  const pos = Array(n + 1).fill(0)
  pegs.forEach((peg, p) => peg.forEach(k => { pos[k] = p }))
  return pos
}

export function posToPegs(pos: number[], n: number): HanoiPegs {
  const pegs: HanoiPegs = [[], [], []]
  for (let k = n; k >= 1; k--) pegs[pos[k]].push(k) // 大盘先放，保证合法
  return pegs
}

/**
 * 从任意合法状态把全部圆盘叠到 target 柱的最少步数。
 * 从最大盘往下看：若圆盘 k 已在当前目标柱上则无需移动；
 * 否则必须先把 1..k-1 移到第三根柱子，再移动 k（1 步），再把 k-1 层塔叠回来（2^(k-1)-1 步）。
 */
export function minMovesToTower(pos: number[], n: number, target: number): number {
  let total = 0
  let t = target
  for (let k = n; k >= 1; k--) {
    if (pos[k] === t) continue
    total += 2 ** (k - 1)
    t = 3 - pos[k] - t
  }
  return total
}

export const classicPuzzle = (n: number) => ({
  pegs: [range(1, n).reverse(), [], []] as HanoiPegs,
  target: 2,
  min: 2 ** n - 1,
})

/** 随机残局：圆盘随机分布、目标柱随机，且最少步数不低于经典解的一半 */
export function randomPuzzle(n: number) {
  const threshold = Math.max(3, Math.ceil((2 ** n - 1) / 2))
  for (let tries = 0; tries < 1000; tries++) {
    const pos = [0, ...Array.from({ length: n }, () => randInt(0, 2))]
    const target = randInt(0, 2)
    const min = minMovesToTower(pos, n, target)
    if (min >= threshold) return { pegs: posToPegs(pos, n), target, min }
  }
  return classicPuzzle(n)
}
