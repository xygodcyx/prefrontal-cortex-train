/**
 * 成绩海报：用 canvas 绘制，返回 PNG data URL（用于 sharePicture / saveImageToAlbum / 网页下载）
 */
import type { GameMeta } from './types'
import { tint } from './utils'

export interface PosterData {
  game: GameMeta
  label: string
  score: string
  unit: string
  badge?: string
  details: [string, string][]
  /** 二维码图片（data URL），可选 */
  qr?: string
}

const W = 750
const FONT = '-apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif'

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

export async function drawPoster(d: PosterData): Promise<string> {
  // 按内容计算高度：徽章、明细行数不同时不留大片空白
  const items = d.details.slice(0, 6)
  const detailTop = d.badge ? 580 : 510
  const cardBottom = detailTop + Math.ceil(items.length / 2) * 100 + 30
  const footTop = cardBottom + 30
  const H = footTop + (d.qr ? 190 : 100)

  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const c = canvas.getContext('2d')!
  const color = d.game.color

  // 背景
  c.fillStyle = '#f3f7f5'
  c.fillRect(0, 0, W, H)
  c.fillStyle = tint(color, 0.1)
  c.fillRect(0, 0, W, 300)

  // 主卡片
  c.save()
  c.shadowColor = 'rgba(20,50,40,.10)'
  c.shadowBlur = 40
  c.shadowOffsetY = 12
  c.fillStyle = '#fff'
  roundRect(c, 40, 120, W - 80, cardBottom - 120, 40)
  c.fill()
  c.restore()

  // 图标
  c.fillStyle = tint(color, 0.13)
  roundRect(c, W / 2 - 60, 60, 120, 120, 36)
  c.fill()
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d.game.icon}</svg>`
  const icon = await loadImage('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg))
  if (icon) c.drawImage(icon, W / 2 - 34, 86, 68, 68)

  c.textAlign = 'center'
  c.textBaseline = 'alphabetic'
  c.fillStyle = '#1d2a27'
  c.font = `700 44px ${FONT}`
  c.fillText(d.game.name, W / 2, 250)
  c.fillStyle = '#74847f'
  c.font = `400 26px ${FONT}`
  c.fillText(d.label, W / 2, 292)

  // 成绩
  c.font = `800 132px ${FONT}`
  const sw = c.measureText(d.score).width
  c.font = `600 36px ${FONT}`
  const uw = d.unit ? c.measureText(d.unit).width + 10 : 0
  const x0 = W / 2 - (sw + uw) / 2
  c.textAlign = 'left'
  c.fillStyle = color
  c.font = `800 132px ${FONT}`
  c.fillText(d.score, x0, 450)
  if (d.unit) {
    c.font = `600 36px ${FONT}`
    c.fillText(d.unit, x0 + sw + 10, 450)
  }
  c.textAlign = 'center'

  if (d.badge) {
    c.font = `600 24px ${FONT}`
    const bw = c.measureText(d.badge).width + 44
    c.fillStyle = '#fff6dd'
    roundRect(c, W / 2 - bw / 2, 482, bw, 46, 23)
    c.fill()
    c.fillStyle = '#b7791f'
    c.fillText(d.badge, W / 2, 513)
  }

  // 明细（最多 6 项，两列）
  const colW = (W - 160) / 2
  items.forEach(([k, v], i) => {
    const cx = 80 + (i % 2) * colW + colW / 2
    const cy = detailTop + Math.floor(i / 2) * 100
    c.fillStyle = '#f3f7f5'
    roundRect(c, cx - colW / 2 + 8, cy - 8, colW - 16, 84, 20)
    c.fill()
    c.fillStyle = '#1d2a27'
    c.font = `700 30px ${FONT}`
    c.fillText(v, cx, cy + 34)
    c.fillStyle = '#74847f'
    c.font = `400 21px ${FONT}`
    c.fillText(k, cx, cy + 64)
  })

  // 底部
  const date = new Date()
  const ds = `${date.getFullYear()}.${date.getMonth() + 1}.${date.getDate()}`
  const qr = d.qr ? await loadImage(d.qr) : null
  if (qr) {
    c.fillStyle = '#fff'
    roundRect(c, 40, footTop, W - 80, 160, 32)
    c.fill()
    c.drawImage(qr, 64, footTop + 16, 128, 128)
    c.textAlign = 'left'
    c.fillStyle = '#1d2a27'
    c.font = `700 32px ${FONT}`
    c.fillText('前额叶训练', 220, footTop + 70)
    c.fillStyle = '#74847f'
    c.font = `400 24px ${FONT}`
    c.fillText(`扫码一起练 · ${ds}`, 220, footTop + 114)
  } else {
    c.fillStyle = '#74847f'
    c.font = `400 24px ${FONT}`
    c.fillText(`前额叶训练 · ${ds}`, W / 2, footTop + 40)
  }

  return canvas.toDataURL('image/png')
}
