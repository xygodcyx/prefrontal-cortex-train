<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useGame } from '@/core/game'
import { pick, range } from '@/core/utils'

const g = useGame()
const n = Number(g.settings.grid)
const rev = g.settings.order === 'rev'
const fast = g.settings.speed === 'fast'
const ON = fast ? 380 : 580
const OFF = fast ? 160 : 240
const MAX_LIVES = 2

// 五声音阶，每个格子一个音
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31, 33, 36]
const freq = (i: number) => 262 * Math.pow(2, SCALE[i % SCALE.length] / 12)

const cells = ref<string[]>(Array(n * n).fill(''))
const status = ref('')
const statusCls = ref('')
const phase = ref<'show' | 'input' | 'wait'>('wait')

let len = 3
let lives = MAX_LIVES
let best = 0
let seq: number[] = []
let input = 0
const cellTimers: number[] = []

function setCell(i: number, cls: string, dur = 0) {
  g.cancel(cellTimers[i])
  cells.value[i] = cls
  if (dur) cellTimers[i] = g.after(dur, () => { cells.value[i] = '' })
}

function setStatus(text: string, cls = '') {
  status.value = text
  statusCls.value = cls
}

function updHud() {
  g.hud([
    ['长度', len],
    ['机会', '♥'.repeat(Math.max(0, lives)) + '♡'.repeat(MAX_LIVES - Math.max(0, lives))],
    ['最佳', best],
  ])
}

function gen(): number[] {
  const all = range(0, n * n - 1)
  const s: number[] = []
  for (let i = 0; i < len; i++) s.push(pick(all.filter(x => x !== s[i - 1])))
  return s
}

function round() {
  phase.value = 'show'
  setStatus('记住顺序…', 'hl')
  seq = gen()
  seq.forEach((c, k) => {
    g.after(500 + k * (ON + OFF), () => {
      setCell(c, 'lit', ON)
      g.tone(freq(c), (ON / 1000) * 0.9, 'sine', 0.06)
    })
  })
  g.after(500 + len * (ON + OFF), () => {
    phase.value = 'input'
    input = 0
    setStatus(rev ? '倒序点击（从最后一个开始）' : '按顺序点击')
  })
  updHud()
}

function tap(i: number) {
  if (phase.value !== 'input') return
  const expected = rev ? seq[len - 1 - input] : seq[input]
  if (i === expected) {
    setCell(i, 'lit', 200)
    g.tone(freq(i), 0.15, 'sine', 0.06)
    input++
    if (input === len) {
      phase.value = 'wait'
      best = len
      setStatus('正确！', 'ok')
      g.after(250, () => seq.forEach(c => setCell(c, 'ok', 500)))
      len++
      g.after(1000, round)
    }
  } else {
    phase.value = 'wait'
    setCell(i, 'err', 700)
    setCell(expected, 'hint', 700)
    g.sound('bad')
    g.vibrate(60)
    lives--
    if (lives <= 0) {
      setStatus('训练结束', 'bad')
      g.after(1100, done)
    } else {
      setStatus(`错了，还剩 ${lives} 次机会`, 'bad')
      g.after(1400, round)
    }
  }
  updHud()
}

function done() {
  const note =
    best >= 9 ? '惊人的记忆广度！已经远超常人水平。'
    : best >= 7 ? '非常好！普通成年人的视空间记忆广度约为 5–7 个。'
    : best >= 5 ? '处于正常水平（5–7 个），坚持练习可以继续提升。'
    : '多练几次，尝试把序列分成小组（如 3 个一组）来记忆。'
  g.finish({
    score: best,
    details: [
      ['最长序列', `${best} 个`],
      ['模式', rev ? '倒序' : '正序'],
    ],
    note,
  })
}

onMounted(round)
</script>

<template>
  <div class="status" :class="statusCls">{{ status }}</div>
  <div class="sq-grid" :class="{ wait: phase !== 'input' }" :style="{ '--n': n }">
    <button
      v-for="(cls, i) in cells"
      :key="i"
      class="sq-cell"
      :class="cls"
      :aria-label="`格子 ${i + 1}`"
      @pointerdown.prevent="tap(i)"
    />
  </div>
</template>
