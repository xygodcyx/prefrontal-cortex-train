/**
 * 排行榜（平台固定 5 个榜位，分数为整数、从高到低排序）
 *
 * 为保证同一榜上的成绩可比，每个榜只收「固定设置」下的成绩；用时类成绩取负数（越快越高）。
 * 修改这里即可调整榜位含义。注意：已上线后改变某榜的计分方式会让新旧成绩混在一起。
 */
import type { Settings } from './types'
import { trainingDays } from './records'
import { save, store } from './store'
import { getToy, withBackoff } from './toy'

export interface BoardDef {
  board: number
  title: string
  /** 榜单说明：收哪种设置的成绩、怎么排名 */
  desc: string
  /** 对应的训练（训练天数榜为空） */
  gameId?: string
  /** 「去训练」时套用的设置 */
  preset?: Settings
  match(gameId: string, s: Settings): boolean
  /** 本地成绩 → 上榜分数（整数） */
  toRank(score: number, s: Settings): number
  /** 上榜分数 → 展示文本 */
  fmt(v: number): string
}

export const BOARDS: BoardDef[] = [
  {
    board: 1,
    title: '舒尔特方格',
    desc: '5×5 · 标准模式 · 按用时排名',
    gameId: 'schulte',
    preset: { size: 5, mode: 'std' },
    match: (id, s) => id === 'schulte' && String(s.size) === '5' && s.mode === 'std',
    toRank: score => -Math.round(score * 100),
    fmt: v => `${(-v / 100).toFixed(2)} 秒`,
  },
  {
    board: 2,
    title: '色卡冲突',
    desc: '选颜色 · 30 题 · 按得分排名',
    gameId: 'stroop',
    preset: { rule: 'ink', count: 30 },
    match: (id, s) => id === 'stroop' && s.rule === 'ink' && String(s.count) === '30',
    toRank: score => Math.round(score),
    fmt: v => `${v} 分`,
  },
  {
    board: 3,
    title: '序列记忆',
    desc: '3×3 · 正序 · 标准速度 · 按最长序列排名',
    gameId: 'sequence',
    preset: { grid: 3, order: 'fwd', speed: 'normal' },
    match: (id, s) => id === 'sequence' && String(s.grid) === '3' && s.order === 'fwd' && s.speed === 'normal',
    toRank: score => Math.round(score),
    fmt: v => `${v} 个`,
  },
  {
    board: 4,
    title: 'N-Back',
    desc: '标准节奏 · 任一模式 · 先比 N 值，再比正确率',
    gameId: 'nback',
    preset: { speed: 'normal' },
    match: (id, s) => id === 'nback' && s.speed === 'normal',
    toRank: (score, s) => Number(s.n) * 1000 + Math.round(score),
    fmt: v => `${Math.floor(v / 1000)}-Back · ${v % 1000}%`,
  },
  {
    board: 5,
    title: '训练天数',
    desc: '累计训练天数 · 完成任意训练即计入当天',
    match: () => false,
    toRank: () => trainingDays().size,
    fmt: v => `${v} 天`,
  },
]

export const DAYS_BOARD = 5

/** 本局成绩可以进入的榜（训练天数榜单独处理） */
export const boardFor = (gameId: string, s: Settings) => BOARDS.find(b => b.match(gameId, s)) || null

export interface SubmitResult {
  /** 平台返回的我的总榜最佳（上榜分数） */
  best: number
  /** 本周名次（查询失败时为空） */
  weekRank: number | null
}

/** 提交一局成绩，并查询本周名次 */
export async function submitToBoard(def: BoardDef, score: number, s: Settings): Promise<SubmitResult> {
  const toy = getToy()
  if (!toy) throw { type: 'unsupported' }
  const r = await withBackoff(() => toy.submitScore({ board: def.board, score: def.toRank(score, s) }))
  // 首次提交会由平台完成用户数据确认；成功后之后的成绩自动提交
  if (!store.prefs.rankAuto) {
    store.prefs.rankAuto = true
    save()
  }
  let weekRank: number | null = null
  try {
    const mine = await toy.getMyRank({ board: def.board, period: 'week' })
    if (mine.ranked) weekRank = mine.rank
  } catch {
    /* 名次只是附加信息 */
  }
  return { best: r.score, weekRank }
}

/**
 * 训练天数榜：天数增加时才提交（每天最多一次），且只在用户已同意过上榜之后进行
 */
export async function submitTrainingDays() {
  const toy = getToy()
  if (!toy || !store.prefs.rankAuto) return
  const n = trainingDays().size
  if (n <= store.prefs.daysSubmitted) return
  try {
    await withBackoff(() => toy.submitScore({ board: DAYS_BOARD, score: n }))
    store.prefs.daysSubmitted = n
    save()
  } catch {
    /* 下次完成训练时再试 */
  }
}
