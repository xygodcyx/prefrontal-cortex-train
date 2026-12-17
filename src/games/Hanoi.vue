<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useGame } from '@/core/game'
import { flash, fmtPct, mean } from '@/core/utils'
import { icons } from '@/core/icons'
import Icon from '@/components/Icon.vue'
import { classicPuzzle, randomPuzzle, type HanoiPegs } from './logic/hanoi'

const g = useGame()
const n = Number(g.settings.disks)
const random = g.settings.mode === 'random'
const PUZZLES = random ? 3 : 1

const pegs = ref<HanoiPegs>([[], [], []])
const target = ref(2)
const sel = ref<number | null>(null)
const status = ref('')
const statusCls = ref('')
const pegEls: HTMLElement[] = []

let start: HanoiPegs = []
let minMoves = 0
let moves = 0
let puzzle = 0
let solving = false
let t0: number | null = null // 经典：首次移动开始计时；残局：出题即计时
const results: { min: number; moves: number; time: number }[] = []
const tAll = g.now()

const clone = (s: HanoiPegs) => s.map(p => p.slice())
const elapsed = () => (t0 == null ? 0 : (g.now() - t0) / 1000)

function updHud() {
  g.hud(
    random
      ? [['题目', `${puzzle}/${PUZZLES}`], ['步数', moves], ['最少', minMoves]]
      : [['步数', moves], ['最少', minMoves], ['用时', elapsed().toFixed(1)]],
  )
}

function newPuzzle() {
  puzzle++
  const p = random ? randomPuzzle(n) : classicPuzzle(n)
  start = p.pegs
  target.value = p.target
  minMoves = p.min
  pegs.value = clone(start)
  sel.value = null
  moves = 0
  t0 = random ? g.now() : null
  solving = true
  status.value = random ? '把所有圆盘叠到标有「目标」的柱子上' : '把整座塔移到最右边的柱子上'
  statusCls.value = ''
  updHud()
}

function reset() {
  if (!solving) return
  if (random) {
    // 残局：恢复本题初始状态，步数继续累计
    pegs.value = clone(start)
    sel.value = null
  } else {
    puzzle = 0
    newPuzzle()
  }
}

const top = (p: number) => pegs.value[p][pegs.value[p].length - 1]

function tapPeg(p: number) {
  if (!solving) return
  if (sel.value == null) {
    if (pegs.value[p].length) {
      sel.value = p
      g.sound('tap')
    }
    return
  }
  if (sel.value === p) {
    sel.value = null
    return
  }
  const d = top(sel.value)
  const t = top(p)
  if (t === undefined || d < t) {
    pegs.value[p].push(pegs.value[sel.value].pop()!)
    moves++
    if (t0 == null) t0 = g.now()
    sel.value = null
    g.sound('tap')
    updHud()
    if (pegs.value[target.value].length === n) solved()
  } else {
    flash(pegEls[p], 'shake')
    g.sound('bad')
    g.vibrate(40)
    sel.value = null
  }
}

function solved() {
  solving = false
  results.push({ min: minMoves, moves, time: elapsed() })
  if (!random) {
    g.after(350, done)
    return
  }
  if (moves === minMoves) {
    status.value = '完美！最少步数 ✓'
    statusCls.value = 'ok'
    g.sound('good')
  } else {
    status.value = `完成（${moves} 步，最少 ${minMoves} 步）`
    statusCls.value = 'hl'
  }
  g.after(1200, () => (puzzle >= PUZZLES ? done() : newPuzzle()))
}

function done() {
  if (!random) {
    const r = results[0]
    g.finish({
      score: Math.round(r.time * 10) / 10,
      details: [
        ['用时', r.time.toFixed(1) + ' 秒'],
        ['步数', `${r.moves} / ${r.min}`],
        ['步数效率', fmtPct(r.min / r.moves)],
        ['层数', `${n} 层`],
      ],
      note: r.moves === r.min ? '完美！以最少步数完成。经典开局解法固定，可以试试「随机残局」模式，每题都是新的。' : `最少只需 ${r.min} 步，想想每一步的子目标，下次争取更少步数。`,
    })
    return
  }
  const eff = mean(results.map(r => r.min / r.moves))
  const perfect = results.filter(r => r.moves === r.min).length
  g.finish({
    score: Math.round(eff * 100),
    details: [
      ['平均效率', fmtPct(eff)],
      ['完美题数', `${perfect} / ${PUZZLES}`],
      ['总步数 / 最少', `${results.reduce((s, r) => s + r.moves, 0)} / ${results.reduce((s, r) => s + r.min, 0)}`],
      ['总用时', ((g.now() - tAll) / 1000).toFixed(0) + ' 秒'],
    ],
    note: '残局的思路：先看最大的那个圆盘——它要去目标柱，就得先把比它小的所有圆盘挪到“第三根”柱子上，然后依次往下递归。',
  })
}

/** 圆盘宽度与颜色（扁平高对比色板） */
const DISK_PALETTE = ['#38bdf8', '#4ade80', '#ffd43b', '#fb923c', '#ff6b6b', '#f472b6', '#c084fc']
const diskStyle = (size: number) => {
  const k = n === 1 ? 1 : (size - 1) / (n - 1)
  return { width: `${30 + 66 * k}%`, background: DISK_PALETTE[(size - 1) % DISK_PALETTE.length] }
}

onMounted(() => {
  newPuzzle()
  if (!random) g.every(200, updHud)
})
</script>

<template>
  <div class="status" :class="statusCls">{{ status }}</div>
  <div class="hn-board" :style="{ '--n': n }">
    <div
      v-for="(peg, p) in pegs"
      :key="p"
      :ref="el => { if (el) pegEls[p] = el as HTMLElement }"
      class="hn-peg"
      :class="{ sel: sel === p, target: target === p }"
      @pointerdown.prevent="tapPeg(p)"
    >
      <div class="hn-pole" />
      <div
        v-for="(size, k) in peg"
        :key="size"
        class="hn-disk"
        :class="{ lifted: sel === p && k === peg.length - 1 }"
        :style="diskStyle(size)"
      />
    </div>
    <div class="hn-base" />
    <div v-for="p in 3" :key="'l' + p" class="hn-label">
      <span v-if="target === p - 1" class="hn-flag">目标</span>
    </div>
  </div>
  <div class="tw-actions">
    <button class="chip-btn" @click="reset"><Icon :d="icons.reset" />{{ random ? '重置本题' : '重来' }}</button>
  </div>
</template>
