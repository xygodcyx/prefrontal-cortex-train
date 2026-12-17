<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useFeedback, useGame } from '@/core/game'
import { fmtMs, fmtPct, mean, randInt, rtPoints } from '@/core/utils'
import { icons } from '@/core/icons'
import Icon from '@/components/Icon.vue'
import FeedbackBubble from '@/components/FeedbackBubble.vue'

/** 0 = 左, 1 = 右 */
type Dir = 0 | 1
interface Trial { dir: Dir; cong: boolean; t: number; timer: number }
interface Res { ok: boolean; rt: number; cong: boolean }

const g = useGame()
const { fb, show: showFb } = useFeedback()
const total = Number(g.settings.count)
const timeout = g.settings.mode === 'timed' ? 1000 : 3000

const arrows = ref<Dir[]>([])
const phase = ref<'fix' | 'show' | 'blank'>('blank')
const offset = ref(0)

let idx = 0
let score = 0
let trial: Trial | null = null
const results: Res[] = []

function updHud() {
  g.hud([
    ['进度', `${Math.min(idx + 1, total)}/${total}`],
    ['正确', results.filter(r => r.ok).length],
    ['得分', score],
  ])
}

function fixation() {
  if (idx >= total) return done()
  phase.value = 'fix'
  g.after(randInt(350, 650), show)
}

function show() {
  const dir: Dir = Math.random() < 0.5 ? 0 : 1
  const cong = Math.random() < 0.5
  const side: Dir = cong ? dir : ((1 - dir) as Dir)
  arrows.value = [side, side, dir, side, side]
  offset.value = randInt(-40, 40) // 轻微随机位置，避免固定注视
  phase.value = 'show'
  trial = { dir, cong, t: g.now(), timer: 0 }
  trial.timer = g.after(timeout, () => respond(-1))
}

function respond(choice: number) {
  const t = trial
  if (!t) return
  trial = null
  g.cancel(t.timer)
  const rt = g.now() - t.t
  const ok = choice === t.dir
  results.push({ ok, rt, cong: t.cong })
  if (ok) {
    score += rtPoints(rt, 350, 1500)
    g.sound('good')
    showFb(true)
  } else {
    g.sound('bad')
    g.vibrate(30)
    showFb(false, choice < 0 ? '超时' : '')
  }
  phase.value = 'blank'
  idx++
  updHud()
  g.after(350, fixation)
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
      ['干扰代价', cong && inc ? `${Math.round(inc - cong)} ms` : '—'],
      ['满分', String(total * 100)],
    ],
    note: '干扰代价越小，说明你越能屏蔽周围无关信息、聚焦在目标上。',
  })
}

g.onKey(e => {
  if (e.key === 'ArrowLeft' || e.key === 'f') respond(0)
  else if (e.key === 'ArrowRight' || e.key === 'j') respond(1)
})
onMounted(() => {
  updHud()
  fixation()
})
</script>

<template>
  <div class="fl-box">
    <div v-if="phase === 'show'" class="fl-row" :style="{ transform: `translateY(${offset}px)` }">
      <Icon v-for="(d, i) in arrows" :key="i" :d="d ? icons.arrowRight : icons.arrowLeft" />
    </div>
    <div v-else-if="phase === 'fix'" class="fl-fix">+</div>
    <FeedbackBubble :fb="fb" />
  </div>
  <div class="big-btns">
    <button class="big-btn" aria-label="左" @pointerdown.prevent="respond(0)"><Icon :d="icons.arrowLeft" /></button>
    <button class="big-btn" aria-label="右" @pointerdown.prevent="respond(1)"><Icon :d="icons.arrowRight" /></button>
  </div>
  <p class="key-hint">键盘：← →</p>
</template>
