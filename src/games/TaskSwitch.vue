<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useFeedback, useGame } from '@/core/game'
import { fmtMs, fmtPct, mean, pick, rtPoints } from '@/core/utils'
import FeedbackBubble from '@/components/FeedbackBubble.vue'

/** parity = 奇偶（上方），mag = 大小（下方） */
type Task = 'parity' | 'mag'
interface Trial { task: Task; num: number; answer: 0 | 1; sw: boolean | null; t: number; timer: number }
interface Res { ok: boolean; rt: number; sw: boolean | null }

const g = useGame()
const { fb, show: showFb } = useFeedback()
const total = Number(g.settings.count)
const alt = g.settings.order === 'alt'
const TIMEOUT = 4000
const NUMS = [1, 2, 3, 4, 6, 7, 8, 9]

const cur = ref<{ task: Task; num: number } | null>(null)
let idx = 0
let score = 0
let prevTask: Task | null = null
let prevNum = 0
let trial: Trial | null = null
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
  const task: Task = alt ? (Math.floor(idx / 2) % 2 === 0 ? 'parity' : 'mag') : Math.random() < 0.5 ? 'parity' : 'mag'
  const num = pick(NUMS.filter(n => n !== prevNum))
  prevNum = num
  const answer: 0 | 1 = task === 'parity' ? (num % 2 === 1 ? 0 : 1) : num < 5 ? 0 : 1
  trial = { task, num, answer, sw: prevTask == null ? null : prevTask !== task, t: g.now(), timer: 0 }
  prevTask = task
  cur.value = { task, num }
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
  results.push({ ok, rt, sw: t.sw })
  if (ok) {
    score += rtPoints(rt, 500, 2500)
    g.sound('good')
    showFb(true)
  } else {
    g.sound('bad')
    g.vibrate(30)
    showFb(false, choice < 0 ? '超时' : '')
  }
  cur.value = null
  idx++
  updHud()
  g.after(400, next)
}

function done() {
  const okRes = results.filter(r => r.ok)
  const rep = mean(okRes.filter(r => r.sw === false).map(r => r.rt))
  const sw = mean(okRes.filter(r => r.sw === true).map(r => r.rt))
  g.finish({
    score,
    details: [
      ['正确率', fmtPct(okRes.length / total)],
      ['平均反应', fmtMs(mean(okRes.map(r => r.rt)))],
      ['重复题反应', fmtMs(rep)],
      ['切换题反应', fmtMs(sw)],
      ['切换代价', rep && sw ? `${Math.round(sw - rep)} ms` : '—'],
      ['满分', String(total * 100)],
    ],
    note: '切换代价 = 规则切换时比规则不变时多花的时间。代价越小，大脑在不同任务间转换越灵活。',
  })
}

g.onKey(e => {
  if (e.key === 'ArrowLeft' || e.key === 'f') respond(0)
  else if (e.key === 'ArrowRight' || e.key === 'j') respond(1)
})
onMounted(() => g.after(300, next))
</script>

<template>
  <div class="ts-board">
    <div class="ts-half top">
      <span class="ts-label">奇偶</span>
      <span v-if="cur?.task === 'parity'" class="ts-num">{{ cur.num }}</span>
    </div>
    <div class="ts-half bottom">
      <span class="ts-label">大小</span>
      <span v-if="cur?.task === 'mag'" class="ts-num">{{ cur.num }}</span>
    </div>
    <FeedbackBubble :fb="fb" />
  </div>
  <div class="big-btns ts-btns">
    <button class="big-btn" @pointerdown.prevent="respond(0)">
      <span class="p">奇数</span><span class="m">小于 5</span>
    </button>
    <button class="big-btn" @pointerdown.prevent="respond(1)">
      <span class="p">偶数</span><span class="m">大于 5</span>
    </button>
  </div>
  <p class="key-hint">键盘：← →</p>
</template>
