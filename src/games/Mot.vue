<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useGame } from '@/core/game'
import { clamp, fmtPct, rand } from '@/core/utils'

interface Ball { x: number; y: number; vx: number; vy: number; target: boolean; sel: boolean }
type Phase = 'cue' | 'move' | 'select' | 'reveal'

const g = useGame()
const K = Number(g.settings.targets)
const M = K * 2 + 2
const ROUNDS = 5
const SPD = ({ slow: 150, mid: 230, fast: 320 } as Record<string, number>)[String(g.settings.speed)] || 230
const CUE_MS = 2200
const MOVE_MS = 6500
const COLOR = '#06b6d4'

const wrap = ref<HTMLDivElement>()
const canvas = ref<HTMLCanvasElement>()
const msg = ref('')

// 逻辑坐标：宽 1000，高按容器比例确定
const W = 1000
let H = 1000
const R = K >= 5 ? 36 : 40
let scale = 1, ox = 0, oy = 0, dpr = 1
let c2d: CanvasRenderingContext2D | null = null

let balls: Ball[] = []
let phase: Phase = 'cue'
let round = 0
let correctTotal = 0
let perfect = 0

function measure() {
  const el = wrap.value, cv = canvas.value
  if (!el || !cv) return
  const r = el.getBoundingClientRect()
  dpr = window.devicePixelRatio || 1
  cv.width = Math.round(r.width * dpr)
  cv.height = Math.round(r.height * dpr)
  scale = Math.min(r.width / W, r.height / H)
  ox = (r.width - W * scale) / 2
  oy = (r.height - H * scale) / 2
}

function updHud() {
  g.hud([
    ['轮次', `${round}/${ROUNDS}`],
    ['正确', `${correctTotal}/${(round - (phase === 'reveal' ? 0 : 1)) * K}`],
  ])
}

function place() {
  balls = []
  let tries = 0
  while (balls.length < M && tries++ < 5000) {
    const x = rand(R + 6, W - R - 6), y = rand(R + 6, H - R - 6)
    if (balls.every(b => (b.x - x) ** 2 + (b.y - y) ** 2 > (2.6 * R) ** 2)) {
      const a = rand(0, Math.PI * 2)
      balls.push({ x, y, vx: Math.cos(a) * SPD, vy: Math.sin(a) * SPD, target: balls.length < K, sel: false })
    }
  }
}

function startRound() {
  round++
  place()
  phase = 'cue'
  msg.value = `记住闪烁的 ${K} 个球`
  updHud()
  g.after(CUE_MS, () => {
    phase = 'move'
    msg.value = '紧紧盯住它们…'
    g.after(MOVE_MS, () => {
      phase = 'select'
      msg.value = `点出 ${K} 个目标`
    })
  })
}

function update(dt: number) {
  for (const b of balls) {
    // 随机转向，让轨迹更难预测
    const a = (Math.random() - 0.5) * 3 * dt
    const cs = Math.cos(a), sn = Math.sin(a)
    const vx = b.vx * cs - b.vy * sn
    b.vy = b.vx * sn + b.vy * cs
    b.vx = vx
    b.x += b.vx * dt
    b.y += b.vy * dt
    if (b.x < R) { b.x = R; b.vx = Math.abs(b.vx) }
    if (b.x > W - R) { b.x = W - R; b.vx = -Math.abs(b.vx) }
    if (b.y < R) { b.y = R; b.vy = Math.abs(b.vy) }
    if (b.y > H - R) { b.y = H - R; b.vy = -Math.abs(b.vy) }
  }
  // 小球间弹性碰撞
  for (let i = 0; i < balls.length; i++) {
    for (let j = i + 1; j < balls.length; j++) {
      const a = balls[i], b = balls[j]
      const dx = b.x - a.x, dy = b.y - a.y
      const d2 = dx * dx + dy * dy
      if (d2 >= 4 * R * R || d2 === 0) continue
      const d = Math.sqrt(d2)
      const nx = dx / d, ny = dy / d
      const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny
      if (rel > 0) {
        a.vx -= rel * nx; a.vy -= rel * ny
        b.vx += rel * nx; b.vy += rel * ny
      }
      const push = (2 * R - d) / 2
      a.x -= nx * push; a.y -= ny * push
      b.x += nx * push; b.y += ny * push
    }
  }
  // 保持恒定速度
  for (const b of balls) {
    const s = Math.hypot(b.vx, b.vy) || 1
    b.vx = (b.vx / s) * SPD
    b.vy = (b.vy / s) * SPD
  }
}

function circle(x: number, y: number, r: number) {
  c2d!.beginPath()
  c2d!.arc(x, y, r, 0, Math.PI * 2)
}

function draw(t: number) {
  const cv = canvas.value
  if (!cv) return
  c2d = c2d || cv.getContext('2d')
  const c = c2d
  if (!c) return
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.clearRect(0, 0, cv.width, cv.height)
  c.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy)

  const dark = window.matchMedia('(prefers-color-scheme: dark)').matches
  const base = dark ? '#5b6f80' : '#a9b9c9'

  for (const b of balls) {
    let fill = base
    let ring: string | null = null
    let dashed = false
    if (phase === 'cue' && b.target) {
      const k = 0.55 + 0.45 * Math.sin(t / 140)
      fill = COLOR
      c.globalAlpha = 0.25 * k
      circle(b.x, b.y, R * 1.55)
      c.fillStyle = COLOR
      c.fill()
      c.globalAlpha = 1
    } else if (phase === 'select' && b.sel) {
      fill = COLOR
      ring = COLOR
    } else if (phase === 'reveal') {
      if (b.sel && b.target) fill = '#22b07d'
      else if (b.sel) fill = '#e5484d'
      else if (b.target) { ring = '#f59f0b'; dashed = true }
    }
    circle(b.x, b.y, R)
    c.fillStyle = fill
    c.fill()
    // 高光
    circle(b.x - R * 0.32, b.y - R * 0.34, R * 0.28)
    c.fillStyle = 'rgba(255,255,255,.35)'
    c.fill()
    if (ring) {
      c.setLineDash(dashed ? [10, 8] : [])
      c.lineWidth = 6
      c.strokeStyle = ring
      circle(b.x, b.y, R + 9)
      c.stroke()
      c.setLineDash([])
    }
  }
}

function onPointer(e: PointerEvent) {
  if (phase !== 'select' || !canvas.value) return
  const r = canvas.value.getBoundingClientRect()
  const x = (e.clientX - r.left - ox) / scale
  const y = (e.clientY - r.top - oy) / scale
  let best: Ball | null = null
  let bd = (R * 1.8) ** 2
  for (const b of balls) {
    const d = (b.x - x) ** 2 + (b.y - y) ** 2
    if (d < bd) { bd = d; best = b }
  }
  if (!best) return
  best.sel = !best.sel
  g.sound('tap')
  const n = balls.filter(b => b.sel).length
  msg.value = `点出 ${K} 个目标（已选 ${n}）`
  if (n === K) {
    phase = 'reveal'
    g.after(150, reveal)
  }
}

function reveal() {
  const c = balls.filter(b => b.sel && b.target).length
  correctTotal += c
  if (c === K) { perfect++; g.sound('good') } else g.sound('bad')
  msg.value = c === K ? `全部正确！` : `${c} / ${K} 正确`
  updHud()
  g.after(1700, () => (round >= ROUNDS ? done() : startRound()))
}

function done() {
  const acc = correctTotal / (K * ROUNDS)
  g.finish({
    score: Math.round(acc * 100),
    details: [
      ['正确率', fmtPct(acc)],
      ['找对目标', `${correctTotal} / ${K * ROUNDS}`],
      ['全对轮数', `${perfect} / ${ROUNDS}`],
      ['小球总数', String(M)],
    ],
    note: acc >= 0.9 ? '追踪能力很强！可以增加目标数或提高速度。' : '追踪时尝试把目标想象成一个不断变形的多边形，比逐个盯住更有效。',
  })
}

onMounted(() => {
  const r = wrap.value!.getBoundingClientRect()
  H = W * clamp(r.height / Math.max(1, r.width), 0.6, 1.5)
  measure()
  const onResize = () => measure()
  window.addEventListener('resize', onResize)
  g.onCleanup(() => window.removeEventListener('resize', onResize))
  startRound()
  g.loop((dt, t) => {
    if (phase === 'move') update(dt)
    draw(t)
  })
})
</script>

<template>
  <div class="status hl">{{ msg }}</div>
  <div ref="wrap" class="mot-wrap">
    <canvas ref="canvas" class="mot-canvas" @pointerdown.prevent="onPointer" />
  </div>
</template>
