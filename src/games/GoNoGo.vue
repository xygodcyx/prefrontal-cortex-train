<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useFeedback, useGame } from '@/core/game'
import { fmtMs, fmtPct, mean, randInt, rtPoints, shuffle } from '@/core/utils'
import FeedbackBubble from '@/components/FeedbackBubble.vue'

interface Cur { go: boolean; t: number; timer: number }
interface Res { go: boolean; pressed: boolean; rt: number }

const g = useGame()
const { fb, show: showFb } = useFeedback()
const total = Number(g.settings.count)
const dur = g.settings.speed === 'fast' ? 550 : 800

// 25% No-Go，打乱顺序
const nNo = Math.round(total * 0.25)
const seq = shuffle([...Array(nNo).fill(false), ...Array(total - nNo).fill(true)] as boolean[])

const stim = ref<'' | 'fix' | 'go' | 'nogo'>('')
let idx = 0
let score = 0
let cur: Cur | null = null
const results: Res[] = []

function updHud() {
  g.hud([
    ['进度', `${Math.min(idx + 1, total)}/${total}`],
    ['得分', score],
  ])
}

function fixation() {
  if (idx >= total) return done()
  stim.value = 'fix'
  cur = null
  g.after(randInt(500, 1100), show)
}

function show() {
  const go = seq[idx]
  stim.value = go ? 'go' : 'nogo'
  cur = { go, t: g.now(), timer: 0 }
  cur.timer = g.after(dur, () => end(false))
}

function press() {
  if (!cur) return
  g.cancel(cur.timer)
  end(true)
}

function end(pressed: boolean) {
  const c = cur
  if (!c) return
  cur = null
  const rt = g.now() - c.t
  if (c.go && pressed) {
    score += rtPoints(rt, 300, 900)
    g.sound('good')
    showFb(true)
  } else if (c.go && !pressed) {
    g.sound('bad')
    showFb(false, '太慢了')
  } else if (!c.go && pressed) {
    g.sound('bad')
    g.vibrate(40)
    showFb(false, '不该点')
  } else {
    score += 100
    showFb(true, '忍住了')
  }
  results.push({ go: c.go, pressed, rt })
  stim.value = ''
  idx++
  updHud()
  g.after(300, fixation)
}

function done() {
  const goRes = results.filter(r => r.go)
  const noRes = results.filter(r => !r.go)
  const hits = goRes.filter(r => r.pressed)
  const correct = hits.length + noRes.filter(r => !r.pressed).length
  g.finish({
    score,
    details: [
      ['正确率', fmtPct(correct / total)],
      ['平均反应', fmtMs(mean(hits.map(r => r.rt)))],
      ['抑制成功率', noRes.length ? fmtPct(noRes.filter(r => !r.pressed).length / noRes.length) : '—'],
      ['误按 / 漏按', `${noRes.filter(r => r.pressed).length} / ${goRes.length - hits.length}`],
    ],
    note: '抑制成功率反映“踩刹车”的能力；在保证不误按的前提下提高反应速度，是这个训练的目标。',
  })
}

g.onKey(e => {
  if (e.code === 'Space') {
    e.preventDefault()
    press()
  }
})
onMounted(() => {
  updHud()
  fixation()
})
</script>

<template>
  <div class="gng-zone" @pointerdown.prevent="press">
    <div class="gng-stim" :class="stim" />
    <FeedbackBubble :fb="fb" />
  </div>
  <div class="gng-hint">
    <span><i style="background: var(--ok); border-radius: 50%" />点击</span>
    <span><i style="background: var(--bad); border-radius: 3px" />不要点</span>
  </div>
  <p class="key-hint">键盘：空格键</p>
</template>
