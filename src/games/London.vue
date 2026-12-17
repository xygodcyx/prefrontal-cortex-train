<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useGame } from '@/core/game'
import { fmtPct, mean } from '@/core/utils'
import { icons } from '@/core/icons'
import { getSeen, markSeen, resetSeen } from '@/core/store'
import Icon from '@/components/Icon.vue'
import LondonBoard from '@/components/LondonBoard.vue'
import { BALL_COLORS, LEVELS, cloneState, getPool, pickPuzzle, stateKey, type LState } from './logic/london'

const g = useGame()
const levelId = String(g.settings.level) in LEVELS ? String(g.settings.level) : 'mid'
const level = LEVELS[levelId]
const CAPS = level.caps
const COLORS = BALL_COLORS.slice(0, level.balls)
const dense = Math.max(...CAPS) > 3
const total = Number(g.settings.count)
const pool = getPool(levelId)
const SEEN_NS = `london:${levelId}`

const cur = ref<LState>(CAPS.map(() => []))
const goal = ref<LState>(CAPS.map(() => []))
const sel = ref<number | null>(null)
const status = ref('')
const statusCls = ref('')
const isNew = ref(true)
const board = ref<InstanceType<typeof LondonBoard>>()

let start: LState = []
let minMoves = 0
let moves = 0
let puzzle = 0
let solving = false
let tStart = 0
let tFirst: number | null = null
let cycledThisRun = false
const results: { min: number; moves: number; plan: number; time: number }[] = []
const tAll = g.now()

function updHud() {
  g.hud([
    ['题目', `${puzzle}/${total}`],
    ['步数', moves],
    ['最少', minMoves],
  ])
}

function newPuzzle() {
  puzzle++
  const seen = getSeen(SEEN_NS)
  const { puzzle: p, cycled } = pickPuzzle(pool, seen)
  if (cycled) {
    // 本难度题库已全部做过一遍：开启新一轮
    resetSeen(SEEN_NS)
    cycledThisRun = true
  }
  isNew.value = !cycled
  markSeen(SEEN_NS, p.id)
  start = p.start
  goal.value = cloneState(p.goal)
  minMoves = p.min
  cur.value = cloneState(start)
  sel.value = null
  moves = 0
  tStart = g.now()
  tFirst = null
  solving = true
  status.value = cycled ? '题库已全部完成一轮，开始新一轮 🎉' : '先在脑中规划好，再动手'
  statusCls.value = cycled ? 'ok' : ''
  updHud()
}

function tapPeg(p: number) {
  if (!solving) return
  if (sel.value == null) {
    if (cur.value[p].length) {
      sel.value = p
      g.sound('tap')
    }
    return
  }
  if (sel.value === p) {
    sel.value = null
    return
  }
  if (cur.value[p].length >= CAPS[p]) {
    board.value?.shake(p)
    g.sound('bad')
    g.vibrate(40)
    sel.value = null
    return
  }
  cur.value[p].push(cur.value[sel.value].pop()!)
  sel.value = null
  moves++
  if (tFirst == null) tFirst = g.now()
  g.sound('tap')
  updHud()
  if (stateKey(cur.value) === stateKey(goal.value)) solved()
}

function solved() {
  solving = false
  const now = g.now()
  results.push({ min: minMoves, moves, plan: ((tFirst ?? now) - tStart) / 1000, time: (now - tStart) / 1000 })
  if (moves === minMoves) {
    status.value = '完美！最少步数 ✓'
    statusCls.value = 'ok'
    g.sound('good')
  } else {
    status.value = `完成（${moves} 步，最少 ${minMoves} 步）`
    statusCls.value = 'hl'
    g.sound('tap')
  }
  g.after(1200, () => (puzzle >= total ? done() : newPuzzle()))
}

function resetPuzzle() {
  if (!solving) return
  cur.value = cloneState(start)
  sel.value = null
}

function done() {
  const eff = mean(results.map(r => r.min / r.moves))
  const perfect = results.filter(r => r.moves === r.min).length
  const seenCount = getSeen(SEEN_NS).size
  g.finish({
    score: Math.round(eff * 100),
    details: [
      ['平均效率', fmtPct(eff)],
      ['完美题数', `${perfect} / ${total}`],
      ['平均规划时间', mean(results.map(r => r.plan)).toFixed(1) + ' 秒'],
      ['总用时', ((g.now() - tAll) / 1000).toFixed(0) + ' 秒'],
      ['本难度题库', `${seenCount} / ${pool.length}`],
      ['最少步数范围', `${level.range[0]}–${level.range[1]} 步`],
    ],
    note:
      (cycledThisRun ? '本难度的题目你已经全部做过一轮了，之后会开始新一轮。' : '题目按难度从题库中抽取，做过的题不会再出现，直到整个题库完成一轮。') +
      '「规划时间」是看到题目到第一步之间的思考时间，先想清楚整条路径再动手，往往能用更少的步数完成。',
  })
}

onMounted(newPuzzle)
</script>

<template>
  <div class="lt-goal">
    <span class="lbl">目标{{ isNew ? ' · 新题' : '' }}</span>
    <LondonBoard :state="goal" :caps="CAPS" :colors="COLORS" small />
  </div>
  <div class="status" :class="statusCls">{{ status }}</div>
  <LondonBoard ref="board" :state="cur" :caps="CAPS" :colors="COLORS" :sel="sel" :dense="dense" @tap="tapPeg" />
  <div class="tw-actions">
    <button class="chip-btn" @click="resetPuzzle"><Icon :d="icons.reset" />重置本题</button>
  </div>
</template>
