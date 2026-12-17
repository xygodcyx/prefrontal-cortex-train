<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useFeedback, useGame } from '@/core/game'
import { fmtMs, fmtPct, mean, pick, randInt, rtPoints } from '@/core/utils'
import FeedbackBubble from '@/components/FeedbackBubble.vue'

const COLORS = [
  { name: '红', color: '#ef4444', fg: '#ffffff' },
  { name: '绿', color: '#16a34a', fg: '#ffffff' },
  { name: '蓝', color: '#2563eb', fg: '#ffffff' },
  { name: '黄', color: '#eab308', fg: '#141414' },
] as const

type Task = 'ink' | 'word'
interface Trial { w: number; ink: number; cong: boolean; task: Task; answer: number; t: number; timer: number }
interface Res { ok: boolean; rt: number; cong: boolean }

const g = useGame()
const { fb, show: showFb } = useFeedback()
const total = Number(g.settings.count)
const mix = g.settings.rule === 'mix'
const TIMEOUT = 3000

const word = ref('')
const ink = ref('')
const visible = ref(false)
const cue = ref<Task>('ink')

let idx = 0
let score = 0
let trial: Trial | null = null
let prev: { w: number; ink: number } | null = null
const results: Res[] = []

function updHud() {
  g.hud([
    ['进度', `${Math.min(idx + 1, total)}/${total}`],
    ['正确', results.filter(r => r.ok).length],
    ['得分', score],
  ])
}

function next() {
  if (idx >= total) return done()
  let w: number, k: number, cong: boolean
  do {
    cong = Math.random() < 0.25
    w = randInt(0, 3)
    k = cong ? w : pick([0, 1, 2, 3].filter(x => x !== w))
  } while (prev && prev.w === w && prev.ink === k)
  prev = { w, ink: k }
  const task: Task = mix ? (Math.random() < 0.5 ? 'ink' : 'word') : 'ink'
  word.value = COLORS[w].name
  ink.value = COLORS[k].color
  cue.value = task
  visible.value = true
  trial = { w, ink: k, cong, task, answer: task === 'ink' ? k : w, t: g.now(), timer: 0 }
  trial.timer = g.after(TIMEOUT, () => respond(-1))
  updHud()
}

function respond(choice: number) {
  const t = trial
  if (!t) return
  trial = null
  g.cancel(t.timer)
  const rt = g.now() - t.t
  const ok = choice === t.answer
  results.push({ ok, rt, cong: t.cong })
  if (ok) {
    score += rtPoints(rt)
    g.sound('good')
    showFb(true)
  } else {
    g.sound('bad')
    g.vibrate(30)
    showFb(false, choice < 0 ? '超时' : '')
  }
  visible.value = false
  idx++
  updHud()
  g.after(450, next)
}

function done() {
  const okRes = results.filter(r => r.ok)
  const cong = mean(okRes.filter(r => r.cong).map(r => r.rt))
  const inc = mean(okRes.filter(r => !r.cong).map(r => r.rt))
  g.finish({
    score,
    details: [
      ['正确率', fmtPct(okRes.length / total)],
      ['平均反应', fmtMs(mean(okRes.map(r => r.rt)))],
      ['一致题反应', fmtMs(cong)],
      ['冲突题反应', fmtMs(inc)],
      ['冲突代价', cong && inc ? `${Math.round(inc - cong)} ms` : '—'],
      ['满分', String(total * 100)],
    ],
    note: '冲突代价 = 冲突题与一致题的反应时之差，越小说明抑制干扰的能力越强。',
  })
}

g.onKey(e => {
  const k = '1234'.indexOf(e.key)
  if (k >= 0) respond(k)
})
onMounted(next)
</script>

<template>
  <div class="st-area">
    <div v-if="mix" class="st-cue" :class="cue">{{ cue === 'ink' ? '看「颜色」' : '看「字义」' }}</div>
    <div v-else class="st-cue">选择字的颜色</div>
    <div class="st-box">
      <div class="st-word" :class="{ hide: !visible }" :style="{ color: ink }">{{ word }}</div>
      <FeedbackBubble :fb="fb" />
    </div>
  </div>
  <div class="st-btns">
    <button
      v-for="(c, i) in COLORS"
      :key="c.name"
      class="st-btn"
      :style="{ background: c.color, color: c.fg }"
      @pointerdown.prevent="respond(i)"
    >
      {{ c.name }}
    </button>
  </div>
  <p class="key-hint">键盘：1 红 · 2 绿 · 3 蓝 · 4 黄</p>
</template>
