<script setup lang="ts">
import { onMounted, ref } from 'vue'
import type { GameMeta } from '@/core/types'
import { drawPoster } from '@/core/poster'
import { profile } from '@/core/profile'
import { getGameLevel } from '@/core/level'
import { getToy, supports, toyErrorText } from '@/core/toy'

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
const tip = ref('')

/** 分享 / 二维码指向本训练的介绍页（启动时读取 ?g= 跳转） */
const sharePath = `index.html?g=${props.game.id}`

onMounted(async () => {
  can.value = {
    share: await supports('share'),
    sharePicture: await supports('sharePicture'),
    save: await supports('saveImageToAlbum'),
    qr: await supports('getQrCode'),
  }
})

function flashTip(t: string) {
  tip.value = t
  setTimeout(() => { if (tip.value === t) tip.value = '' }, 2200)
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
  try {
    await toy!.sharePicture({ base64Data: poster.value })
  } catch (e) {
    flashTip(toyErrorText(e))
  }
}

async function saveToAlbum() {
  try {
    await toy!.saveImageToAlbum({ base64Data: poster.value, hintMsg: '需要相册权限来保存成绩卡' })
    flashTip('已保存到相册')
  } catch (e) {
    flashTip(toyErrorText(e))
  }
}

function download() {
  const a = document.createElement('a')
  a.href = poster.value
  a.download = `前额叶训练-${props.game.name}.png`
  a.click()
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
        <p v-if="tip" class="sheet-tip">{{ tip }}</p>
        <div class="sheet-actions">
          <template v-if="poster">
            <button v-if="can.sharePicture" class="btn" @click="sharePicture">分享图片</button>
            <button v-if="can.save" class="btn ghost" @click="saveToAlbum">保存到相册</button>
            <button v-if="!can.save" class="btn" @click="download">下载图片</button>
          </template>
          <button class="btn ghost" @click="open = false">关闭</button>
        </div>
      </div>
    </div>
  </Teleport>
</template>
