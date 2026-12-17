<script setup lang="ts">
import { onBeforeUnmount, onMounted, provide, ref } from 'vue'
import Icon from '@/components/Icon.vue'
import GameTile from '@/components/GameTile.vue'
import RankPanel from '@/components/RankPanel.vue'
import ShareBar from '@/components/ShareBar.vue'
import { gameById } from '@/games'
import { icons } from '@/core/icons'
import { GAME_HOST } from '@/core/game'
import { addRecord } from '@/core/store'
import { scheduleFlush } from '@/core/cloud'
import { boardFor, submitTrainingDays } from '@/core/boards'
import { bestOf, fmtScore, getSettings, scoreSpec, variantKey, variantLabel, variantRecords } from '@/core/records'
import { play, unlockAudio } from '@/core/sound'
import { tint } from '@/core/utils'
import type { GameResult, HudItem } from '@/core/types'
import { goBack } from '@/router'

const props = defineProps<{ id: string }>()
const game = gameById[props.id]
const settings = getSettings(game)
const label = variantLabel(game, settings)
const vk = variantKey(game, settings)
const spec = scoreSpec(game, settings)

type Phase = 'countdown' | 'playing' | 'result'
const phase = ref<Phase>('countdown')
const count = ref(3)
const runKey = ref(0)
const hudItems = ref<HudItem[]>([])
const result = ref<{ res: GameResult; isRecord: boolean; prevBest: number | null } | null>(null)

let cdTimer = 0

function start() {
  clearTimeout(cdTimer)
  hudItems.value = []
  result.value = null
  runKey.value++
  if (!game.countdown) {
    phase.value = 'playing'
    return
  }
  phase.value = 'countdown'
  count.value = 3
  const tick = () => {
    if (count.value === 0) {
      phase.value = 'playing'
      return
    }
    play('tick')
    cdTimer = window.setTimeout(() => {
      count.value--
      tick()
    }, 650)
  }
  tick()
}

function finish(res: GameResult) {
  const prev = variantRecords(game, vk)
  const prevBest = bestOf(game, prev, vk)
  const isRecord = prevBest != null && (spec.better === 'low' ? res.score < prevBest : res.score > prevBest)
  addRecord(game.id, { t: Date.now(), v: vk, s: res.score }, spec.better)
  play(isRecord ? 'win' : 'good')
  result.value = { res, isRecord, prevBest }
  phase.value = 'result'
  // 结算时落盘到云端（合并为一次写入）；无专属榜的训练在这里同步训练天数榜（有专属榜的由 RankPanel 顺序提交）
  scheduleFlush()
  if (!boardFor(game.id, settings)) void submitTrainingDays()
}

provide(GAME_HOST, {
  settings,
  hud: items => { hudItems.value = items },
  finish,
})

onMounted(() => {
  document.body.classList.add('playing')
  unlockAudio()
  start()
})
onBeforeUnmount(() => {
  clearTimeout(cdTimer)
  document.body.classList.remove('playing')
})

const back = () => goBack(`/g/${game.id}`)
</script>

<template>
  <div class="play" :style="{ '--c': game.color, '--c-soft': tint(game.color, 0.22) }">
    <div class="play-top">
      <button class="icon-btn" aria-label="退出" @click="back"><Icon :d="icons.close" /></button>
      <div class="play-title">
        <b>{{ phase === 'result' ? '训练完成' : game.name }}</b>
        <small v-if="phase !== 'result'">{{ label }}</small>
      </div>
      <span class="icon-btn ghost" />
    </div>

    <template v-if="phase !== 'result'">
      <div class="hud">
        <div v-for="[l, v] in hudItems" :key="l" class="pill"><b>{{ v }}</b><span>{{ l }}</span></div>
      </div>
      <div class="stage">
        <div v-if="phase === 'countdown'" :key="count" class="countdown pop">{{ count || '' }}</div>
        <component :is="game.component" v-else :key="runKey" />
      </div>
    </template>

    <div v-else-if="result" class="result">
      <GameTile :game="game" size="lg" />
      <div class="r-title">{{ game.name }}</div>
      <div class="r-sub">{{ label }}</div>
      <div class="r-score-box">
        <div class="r-score">
          {{ spec.fmt(result.res.score) }}<small v-if="spec.unit">{{ spec.unit }}</small>
        </div>
      </div>
      <div v-if="result.isRecord" class="r-badge gold"><Icon :d="icons.trophy" />新纪录！</div>
      <div v-else-if="result.prevBest == null" class="r-badge">首次记录</div>
      <div v-else class="r-badge">最佳 {{ fmtScore(game, result.prevBest, vk) }}</div>

      <RankPanel :game-id="game.id" :settings="settings" :score="result.res.score" />

      <div v-if="result.res.details?.length" class="r-details">
        <div v-for="[k, v] in result.res.details" :key="k" class="r-item"><b>{{ v }}</b><span>{{ k }}</span></div>
      </div>
      <p v-if="result.res.note" class="r-note">{{ result.res.note }}</p>

      <ShareBar
        :game="game"
        :label="label"
        :score="spec.fmt(result.res.score)"
        :unit="spec.unit"
        :badge="result.isRecord ? '新纪录' : undefined"
        :details="result.res.details || []"
      />

      <div class="r-actions">
        <button class="btn ghost" @click="back">返回</button>
        <button class="btn" @click="start">再来一次</button>
      </div>
    </div>
  </div>
</template>
