/**
 * 成绩海报（新粗野主义风格）：用 canvas 绘制，返回 PNG data URL
 */
import type { GameMeta } from './types'

export interface PosterData {
  game: GameMeta
  label: string
  score: string
  unit: string
  badge?: string
  details: [string, string][]
  /** 二维码图片（data URL），可选 */
  qr?: string
  /** 底部展示的玩家信息（昵称 · B站等级 · 游戏等级） */
  playerTag?: string
}

const W = 750
const INK = '#141414'
const PAPER = '#f4f1ea'
const FONT = '-apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif'
const MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace'

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise(resolve => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

function roundRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath()
  c.moveTo(x + r, y)
  c.arcTo(x + w, y, x + w, y + h, r)
  c.arcTo(x + w, y + h, x, y + h, r)
  c.arcTo(x, y + h, x, y, r)
  c.arcTo(x, y, x + w, y, r)
  c.closePath()
}

function box(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, fill: string, sh = 8, bw = 4) {
  if (sh) {
    c.fillStyle = INK
    roundRect(c, x + sh, y + sh, w, h, r)
    c.fill()
  }
  c.fillStyle = fill
  roundRect(c, x, y, w, h, r)
  c.fill()
  c.lineWidth = bw
  c.strokeStyle = INK
  c.stroke()
}

export async function drawPoster(d: PosterData): Promise<string> {
  const items = d.details.slice(0, 6)
  const detailTop = d.badge ? 590 : 530
  const cardBottom = detailTop + Math.ceil(items.length / 2) * 102 + 28
  const footTop = cardBottom + 32
  const H = footTop + (d.qr ? 188 : 96)

  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const c = canvas.getContext('2d')!
  const color = d.game.color

  // 纸张底色 + 顶部色带
  c.fillStyle = PAPER
  c.fillRect(0, 0, W, H)
  c.fillStyle = '#ffd43b'
  c.fillRect(0, 0, W, 16)
  c.fillStyle = INK
  c.fillRect(0, 16, W, 4)

  // 主卡片
  box(c, 40, 96, W - 80, cardBottom - 96, 12, '#ffffff', 10, 5)

  // 图标块
  box(c, W / 2 - 54, 42, 108, 108, 10, color, 6, 5)
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${INK}" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">${d.game.icon}</svg>`
  const icon = await loadImage('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg))
  if (icon) c.drawImage(icon, W / 2 - 32, 64, 64, 64)

  c.textAlign = 'center'
  c.textBaseline = 'alphabetic'
  c.fillStyle = INK
  c.font = `900 44px ${FONT}`
  c.fillText(d.game.name, W / 2, 218)
  c.fillStyle = '#52514c'
  c.font = `700 24px ${MONO}`
  c.fillText(d.label, W / 2, 256)

  // 成绩印章块
  box(c, 80, 290, W - 160, 194, 10, color, 8, 5)
  c.font = `900 118px ${MONO}`
  const sw = c.measureText(d.score).width
  c.font = `800 34px ${FONT}`
  const uw = d.unit ? c.measureText(d.unit).width + 10 : 0
  const x0 = W / 2 - (sw + uw) / 2
  c.textAlign = 'left'
  c.fillStyle = INK
  c.font = `900 118px ${MONO}`
  c.fillText(d.score, x0, 428)
  if (d.unit) {
    c.font = `800 34px ${FONT}`
    c.fillText(d.unit, x0 + sw + 10, 428)
  }
  c.textAlign = 'center'

  if (d.badge) {
    c.font = `800 24px ${FONT}`
    const bw = c.measureText(d.badge).width + 44
    box(c, W / 2 - bw / 2, 512, bw, 46, 6, '#ffd43b', 4, 4)
    c.fillStyle = INK
    c.fillText(d.badge, W / 2, 543)
  }

  // 明细（最多 6 项，两列）
  const colW = (W - 160) / 2
  items.forEach(([k, v], i) => {
    const x = 80 + (i % 2) * (colW + 16) - (i % 2 ? 8 : 0)
    const y = detailTop + Math.floor(i / 2) * 102
    const w = colW - 8
    box(c, x, y, w, 84, 8, PAPER, 4, 3.5)
    c.fillStyle = INK
    c.font = `900 29px ${MONO}`
    c.fillText(v, x + w / 2, y + 40)
    c.fillStyle = '#52514c'
    c.font = `700 20px ${FONT}`
    c.fillText(k, x + w / 2, y + 69)
  })

  // 底部
  const date = new Date()
  const ds = `${date.getFullYear()}.${date.getMonth() + 1}.${date.getDate()}`
  const subLine = d.playerTag ? `${d.playerTag} · ${ds}` : `扫码一起练 · ${ds}`
  const qr = d.qr ? await loadImage(d.qr) : null
  if (qr) {
    box(c, 40, footTop, W - 80, 152, 10, '#ffffff', 8, 5)
    c.drawImage(qr, 60, footTop + 14, 124, 124)
    c.lineWidth = 3
    c.strokeStyle = INK
    c.strokeRect(60, footTop + 14, 124, 124)
    c.textAlign = 'left'
    c.fillStyle = INK
    c.font = `900 32px ${FONT}`
    c.fillText('前额叶训练', 214, footTop + 68)
    c.fillStyle = '#52514c'
    c.font = `700 22px ${MONO}`
    c.fillText(subLine, 214, footTop + 110, W - 270)
  } else {
    c.fillStyle = '#52514c'
    c.font = `700 22px ${MONO}`
    c.fillText(`前额叶训练 · ${subLine}`, W / 2, footTop + 44, W - 80)
  }

  return canvas.toDataURL('image/png')
}
