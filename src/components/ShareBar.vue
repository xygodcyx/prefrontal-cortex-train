<script setup lang="ts">
import { onMounted, ref } from 'vue'
import type { GameMeta } from '@/core/types'
import { drawPoster } from '@/core/poster'
import { profile } from '@/core/profile'
import { getGameLevel } from '@/core/level'
import { errType, getToy, supports, toyErrorText } from '@/core/toy'

const props = defineProps<{
  game: GameMeta
  label: string
  score: string
  unit: string
  badge?: string
  details: [string, string][]
}>()

const toy = getToy()
const can = ref({ share: false, sharePicture: false, save: false, qr: false })
const poster = ref('')
const open = ref(false)
const making = ref(false)
const saving = ref(false)
const tip = ref('')

const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)
const isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent)

/** 分享 / 二维码指向本训练的介绍页（启动时读取 ?g= 跳转） */
const sharePath = `index.html?g=${props.game.id}`

let detectPromise: Promise<void> | null = null
function detectAbilities(retry = false) {
  if (!detectPromise || (retry && !can.value.save)) {
    detectPromise = Promise.all([
      supports('share'),
      supports('sharePicture'),
      supports('saveImageToAlbum'),
      supports('getQrCode'),
    ]).then(([share, sharePicture, save, qr]) => {
      can.value = { share, sharePicture, save, qr }
    })
  }
  return detectPromise
}

onMounted(() => {
  void detectAbilities()
})

function flashTip(t: string, ms = 2800) {
  tip.value = t
  window.setTimeout(() => { if (tip.value === t) tip.value = '' }, ms)
}

/** 同步把 PNG data URL 转成 Blob（不能用 await fetch，否则 iOS Safari 会丢失用户手势上下文） */
function dataUrlToBlob(dataUrl: string): Blob {
  const [head, body] = dataUrl.split(',')
  const mime = /data:([^;]+)/.exec(head)?.[1] || 'image/png'
  const bin = atob(body)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return new Blob([bytes], { type: mime })
}

/** 通过 Blob URL + 挂载到 DOM 的 <a> 触发下载（兼容移动端浏览器与 iframe） */
function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.rel = 'noopener'
  a.style.display = 'none'
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

async function shareLink() {
  try {
    await toy!.share({ path: sharePath })
  } catch (e) {
    flashTip(toyErrorText(e))
  }
}

async function makePoster() {
  open.value = true
  // 确保能力探测完成，避免刚进结算页就点按钮时还没拿到 save / qr 能力
  await detectAbilities(true)
  if (poster.value || making.value) return
  making.value = true
  let qr: string | undefined
  if (can.value.qr) {
    try {
      qr = (await toy!.getQrCode({ path: sharePath, size: 256 })).base64
    } catch {
      /* 没有二维码也能出图 */
    }
  }
  try {
    const lv = getGameLevel()
    const tag = [
      profile.loaded ? profile.nickname : '',
      profile.loaded && profile.level !== undefined ? `LV${profile.level}` : '',
      `Lv.${lv.level} ${lv.title}`,
    ]
      .filter(Boolean)
      .join(' · ')
    poster.value = await drawPoster({ ...props, qr, playerTag: tag })
  } finally {
    making.value = false
  }
}

async function sharePicture() {
  if (saving.value || !poster.value) return
  saving.value = true
  try {
    await toy!.sharePicture({ base64Data: poster.value })
  } catch (e) {
    flashTip(toyErrorText(e))
  } finally {
    saving.value = false
  }
}

async function saveToAlbum() {
  if (saving.value || !poster.value) return
  saving.value = true
  try {
    await toy!.saveImageToAlbum({ base64Data: poster.value, hintMsg: '需要相册权限来保存成绩卡' })
    flashTip('已保存到相册')
  } catch (e) {
    const reason = (e as { saveReason?: string } | undefined)?.saveReason
    if (errType(e) === 'unsupported') {
      saving.value = false
      await download()
      return
    }
    if (reason === 'permission_denied') flashTip('未获得相册权限，可在系统设置中开启或长按图片保存', 3600)
    else if (reason === 'user_cancelled') flashTip('已取消保存')
    else flashTip(`${toyErrorText(e)}，可长按上方图片保存`, 3600)
  } finally {
    saving.value = false
  }
}

async function download() {
  if (!poster.value) return
  const filename = `前额叶训练-${props.game.name}.png`
  let blob: Blob
  try {
    blob = dataUrlToBlob(poster.value)
  } catch {
    flashTip('生成下载失败，请长按上方图片保存', 3600)
    return
  }

  // iOS 浏览器对 <a download> 支持不稳定，优先唤起系统保存/分享面板（内含「存储图像」）
  if (isIOS && typeof navigator.share === 'function' && typeof File === 'function') {
    const file = new File([blob], filename, { type: 'image/png' })
    if (!navigator.canShare || navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: `前额叶训练 · ${props.game.name}` })
        return
      } catch (e) {
        if ((e as { name?: string })?.name === 'AbortError') return
        /* iframe 或浏览器禁用 Web Share 时继续降级到 Blob 下载 */
      }
    }
  }

  try {
    triggerBlobDownload(blob, filename)
    flashTip(isMobile ? '已开始下载；如未弹出，请长按上方图片保存' : '已开始下载成绩卡', 3600)
  } catch {
    flashTip('当前浏览器不支持直接下载，请长按上方图片保存', 3600)
  }
}
</script>

<template>
  <div class="share-bar">
    <button class="chip-btn" @click="makePoster">生成成绩卡</button>
    <button v-if="can.share" class="chip-btn" @click="shareLink">分享给好友</button>
  </div>

  <Teleport to="body">
    <div v-if="open" class="sheet-mask" @click.self="open = false">
      <div class="sheet">
        <div class="poster-box">
          <img v-if="poster" :src="poster" alt="成绩卡" />
          <p v-else class="rank-tip">正在生成…</p>
        </div>
        <p v-if="poster && isMobile && !tip" class="poster-hint">长按上方图片也可直接保存到相册</p>
        <p v-if="tip" class="sheet-tip">{{ tip }}</p>
        <div class="sheet-actions">
          <template v-if="poster">
            <button v-if="can.sharePicture" class="btn" :disabled="saving" @click="sharePicture">
              {{ saving ? '处理中…' : '分享图片' }}
            </button>
            <button v-if="can.save" class="btn" :class="{ ghost: can.sharePicture }" :disabled="saving" @click="saveToAlbum">
              {{ saving ? '保存中…' : '保存到相册' }}
            </button>
            <button v-if="!can.save" class="btn" @click="download">下载图片</button>
          </template>
          <button class="btn ghost" @click="open = false">关闭</button>
        </div>
      </div>
    </div>
  </Teleport>
</template>
