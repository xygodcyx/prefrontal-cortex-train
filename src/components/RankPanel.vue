<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import Icon from './Icon.vue'
import { icons } from '@/core/icons'
import type { Settings } from '@/core/types'
import { store } from '@/core/store'
import { boardFor, submitToBoard, type SubmitResult } from '@/core/boards'
import { getToy, isPreview, toyErrorText } from '@/core/toy'

const props = defineProps<{ gameId: string; settings: Settings; score: number }>()
const def = getToy() ? boardFor(props.gameId, props.settings) : null
const preview = isPreview()

const state = ref<'idle' | 'busy' | 'done' | 'error'>('idle')
const result = ref<SubmitResult | null>(null)
const error = ref('')

async function submit() {
  if (!def || state.value === 'busy') return
  state.value = 'busy'
  try {
    result.value = await submitToBoard(def, props.score, props.settings)
    state.value = 'done'
  } catch (e) {
    error.value = toyErrorText(e)
    state.value = 'error'
  }
}

// 结算后自动提交到排行榜（首次提交会由平台弹出数据确认；若用户拒绝则改为手动按钮，不再打扰）
onMounted(() => {
  if (def && !preview && !store.prefs.rankDeclined) void submit()
})
</script>

<template>
  <div v-if="def" class="rank-panel">
    <div class="rp-main">
      <Icon :d="icons.trophy" class="rp-ico" />
      <div class="rp-text">
        <b>{{ def.title }}排行榜</b>
        <small v-if="preview">预览模式不写入榜单，正式发布后可提交上榜</small>
        <small v-else-if="state === 'idle'">{{ def.desc }}</small>
        <small v-else-if="state === 'busy'">正在提交…</small>
        <small v-else-if="state === 'done' && result">
          {{ result.weekRank ? `本周第 ${result.weekRank} 名` : '已提交' }} · 我的最佳 {{ def.fmt(result.best) }}
        </small>
        <small v-else class="bad">{{ error }}</small>
      </div>
    </div>
    <template v-if="!preview">
      <button v-if="state === 'idle'" class="chip-btn solid" @click="submit">提交成绩</button>
      <button v-else-if="state === 'error'" class="chip-btn" @click="submit">重试</button>
      <RouterLink v-else-if="state === 'done'" class="chip-btn" :to="`/rank?b=${def.board}`">查看</RouterLink>
    </template>
  </div>
</template>
