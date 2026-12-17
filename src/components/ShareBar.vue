<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import type { GameMeta } from '@/core/types'
import { drawPoster } from '@/core/poster'
import { profile } from '@/core/profile'
import { getGameLevel } from '@/core/level'
import { errType, getToy, isBiliApp, isPreview, supports, toyErrorText, type ToyError } from '@/core/toy'

const props = defineProps<{
  game: GameMeta
  label: string
  score: string
  unit: string
  badge?: string
  details: [string, string][]
}>()

const toy = getToy()
const preview = isPreview()
const inBiliApp = isBiliApp()
const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)
const isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent)

const can = ref({ share: false, sharePicture: false, save: false, saveMedia: false, qr: false })
const poster = ref('')
const open = ref(false)
const making = ref(false)
const saving = ref(false)
const tip = ref('')

/**
 * 在哔哩哔哩 App 正式页中，优先走原生「保存到相册」：
 * 即使部分 Android 客户端的 toy.getAbilities 未上报或超时，也直接尝试调用 SDK 相册接口，
 * 避免落入 Android WebView 会静默丢弃的 <a download> 路径。
 */
const useAppSave = computed(() => !preview && (can.value.save || can.value.saveMedia || (inBiliApp && !!toy)))

/** 分享 / 二维码指向本训练的介绍页（启动时读取 ?g= 跳转） */
const sharePath = `index.html?g=${props.game.id}`

let detectPromise: Promise<void> | null = null
function detectAbilities(retry = false) {
  if (!detectPromise || (retry && !can.value.save && !can.value.saveMedia)) {
    detectPromise = Promise.all([
      supports('share'),
      supports('sharePicture'),
      supports('saveImageToAlbum'),
      supports('saveMediaToAlbum'),
      supports('getQrCode'),
    ]).then(([share, sharePicture, save, saveMedia, qr]) => {
      can.value = { share, sharePicture, save, saveMedia, qr }
    })
  }
  return detectPromise
}

onMounted(() => {
  void detectAbilities()
})

function flashTip(t: string, ms = 3200) {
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

/** 通过 Blob URL + 挂载到 DOM 的 <a> 触发下载（适用于桌面浏览器与支持下载的手机浏览器） */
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

/** B站 App 原生保存到相册：优先 saveMediaToAlbum，失败再直调 saveImageToAlbum */
async function saveToAlbum() {
  if (saving.value || !poster.value || !toy) return
  saving.value = true
  const hintMsg = '需要相册权限来保存成绩卡'
  const fileName = `pfc-${props.game.id}.png`
  let lastErr: unknown = null

  // 1. 新接口 saveMediaToAlbum（内部在旧端也会自动回落到 saveImageToAlbum）
  if (typeof toy.saveMediaToAlbum === 'function') {
    try {
      await toy.saveMediaToAlbum({ type: 'image', base64Data: poster.value, mimeType: 'image/png', fileName, hintMsg })
      flashTip('已保存到相册')
      saving.value = false
      return
    } catch (e) {
      lastErr = e
      const reason = (e as { saveReason?: string } | undefined)?.saveReason
      if (reason === 'permission_denied' || reason === 'user_cancelled') {
        handleSaveError(e)
        saving.value = false
        return
      }
    }
  }

  // 2. 直接调用 saveImageToAlbum
  try {
    await toy.saveImageToAlbum({ base64Data: poster.value, hintMsg })
    flashTip('已保存到相册')
  } catch (e) {
    handleSaveError(e || lastErr)
  } finally {
    saving.value = false
  }
}

function handleSaveError(e: unknown) {
  const err = e as (ToyError & { saveReason?: string }) | undefined
  if (err?.saveReason === 'permission_denied') {
    flashTip('未获得相册权限，请在系统设置中允许哔哩哔哩访问相册', 4000)
    return
  }
  if (err?.saveReason === 'user_cancelled') {
    flashTip('已取消保存')
    return
  }
  if (errType(e) === 'unsupported') {
    if (inBiliApp) {
      flashTip('当前哔哩哔哩 App 版本暂不支持直接保存，请更新 App 或直接截屏保存', 4500)
    } else {
      void download()
    }
    return
  }
  const tag = [err?.saveReason || err?.type, err?.code].filter(Boolean).join('/')
  flashTip(tag ? `保存失败（${tag}），可直接截屏保存` : '保存失败，可直接截屏保存', 4500)
}

async function download() {
  if (!poster.value) return
  const filename = `前额叶训练-${props.game.name}.png`
  let blob: Blob
  try {
    blob = dataUrlToBlob(poster.value)
  } catch {
    flashTip('生成下载失败，请直接截屏保存', 3600)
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
    flashTip(
      inBiliApp
        ? '预览页不支持写入相册，请直接截屏保存'
        : isMobile
          ? '已开始下载；若未弹出，可长按图片或截屏保存'
          : '已开始下载成绩卡',
      3800,
    )
  } catch {
    flashTip('当前环境不支持直接下载，请截屏保存', 3800)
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
        <p v-if="poster && isMobile && !inBiliApp && !tip" class="poster-hint">如浏览器未触发下载，可长按图片或截屏保存</p>
        <p v-if="tip" class="sheet-tip">{{ tip }}</p>
        <div class="sheet-actions">
          <template v-if="poster">
            <button v-if="can.sharePicture" class="btn" :disabled="saving" @click="sharePicture">
              {{ saving ? '处理中…' : '分享图片' }}
            </button>
            <button v-if="useAppSave" class="btn" :class="{ ghost: can.sharePicture }" :disabled="saving" @click="saveToAlbum">
              {{ saving ? '保存中…' : '保存到相册' }}
            </button>
            <button v-else class="btn" @click="download">下载图片</button>
          </template>
          <button class="btn ghost" @click="open = false">关闭</button>
        </div>
      </div>
    </div>
  </Teleport>
</template>
