<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Icon from '@/components/Icon.vue'
import { icons } from '@/core/icons'
import { BOARDS, localBestRank, submitRawToBoard } from '@/core/boards'
import { gameById } from '@/games'
import { getSettings, saveSettings } from '@/core/records'
import { fixUrl, getToy, isPreview, toyErrorText, withBackoff, type RankItem, type RankPeriod } from '@/core/toy'
import { goBack } from '@/router'

const route = useRoute()
const router = useRouter()
const toy = getToy()
const preview = isPreview()

const PERIODS: [RankPeriod, string][] = [['day', '今日'], ['week', '本周'], ['month', '本月'], ['all', '总榜']]

const boardNo = ref(BOARDS.some(b => b.board === Number(route.query.b)) ? Number(route.query.b) : 1)
const period = ref<RankPeriod>('week')
const def = computed(() => BOARDS.find(b => b.board === boardNo.value)!)

interface View { total: number | null; list: RankItem[]; mine: { ranked: boolean; rank: number; score: number } | null; mineError: string }
const cache = new Map<string, View>() // 本页内缓存，避免重复请求（平台有频率限制）
const view = ref<View | null>(null)
const loading = ref(false)
const error = ref('')
const syncing = ref(false)
const syncError = ref('')

const localBest = computed(() => localBestRank(def.value))
const canSyncLocal = computed(() => {
  if (preview || !view.value || localBest.value == null || !view.value.mine) return false
  if (!view.value.mine.ranked) return true
  return period.value === 'all' && localBest.value > view.value.mine.score
})

async function syncLocal() {
  if (syncing.value || localBest.value == null) return
  syncing.value = true
  syncError.value = ''
  try {
    await submitRawToBoard(def.value.board, localBest.value)
    // 清掉该榜位的各周期缓存后刷新
    for (const k of [...cache.keys()]) if (k.startsWith(`${def.value.board}|`)) cache.delete(k)
    await load(true)
  } catch (e) {
    syncError.value = toyErrorText(e)
  } finally {
    syncing.value = false
  }
}

async function load(force = false) {
  if (!toy || preview) return
  const key = `${boardNo.value}|${period.value}`
  if (!force && cache.has(key)) {
    view.value = cache.get(key)!
    return
  }
  loading.value = true
  error.value = ''
  const req = { board: boardNo.value, period: period.value, limit: 50 }
  try {
    let total: number | null = null
    let list: RankItem[]
    try {
      const info = await withBackoff(() => toy.getRankInfo(req))
      total = info.total
      list = info.list
    } catch (e) {
      // 旧宿主不支持 getRankInfo 时降级
      if ((e as { type?: string })?.type !== 'unsupported') throw e
      list = await withBackoff(() => toy.getRankList(req))
    }
    const v: View = { total, list, mine: null, mineError: '' }
    // 依次请求，不在进页面时并发一批
    try {
      v.mine = await toy.getMyRank({ board: boardNo.value, period: period.value })
    } catch (e) {
      v.mineError = toyErrorText(e)
    }
    cache.set(key, v)
    view.value = v
  } catch (e) {
    error.value = toyErrorText(e)
    view.value = null
  } finally {
    loading.value = false
  }
}

watch([boardNo, period], () => {
  syncError.value = ''
  router.replace({ query: { b: boardNo.value } })
  void load()
}, { immediate: true })

/** 套用该榜要求的设置后去训练 */
function practice() {
  const d = def.value
  if (!d.gameId) return router.push('/')
  const g = gameById[d.gameId]
  saveSettings(g, { ...getSettings(g), ...(d.preset || {}) })
  router.push(`/g/${g.id}`)
}
</script>

<template>
  <div class="page narrow rank-page">
    <header class="subbar">
      <button class="icon-btn" aria-label="返回" @click="goBack('/')"><Icon :d="icons.back" /></button>
      <span class="subbar-title">排行榜</span>
      <button class="icon-btn" :class="{ ghost: !toy || preview }" aria-label="刷新" :disabled="loading" @click="load(true)">
        <Icon :d="icons.reset" />
      </button>
    </header>

    <div v-if="!toy" class="panel empty">
      <p>排行榜需要在哔哩哔哩 Toy 中打开</p>
    </div>

    <template v-else>
      <div class="board-tabs">
        <button v-for="b in BOARDS" :key="b.board" :class="{ on: b.board === boardNo }" @click="boardNo = b.board">
          {{ b.title }}
        </button>
      </div>

      <div class="panel board-info">
        <div>
          <b>{{ def.title }}</b>
          <small>{{ def.desc }}</small>
        </div>
        <button class="chip-btn" @click="practice">{{ def.gameId ? '去训练' : '去打卡' }}</button>
      </div>

      <div class="seg period-seg">
        <button v-for="[p, l] in PERIODS" :key="p" :class="{ on: p === period }" @click="period = p">{{ l }}</button>
      </div>

      <div v-if="preview" class="panel rank-list">
        <p class="rank-tip">当前为发布预览页，排行榜在提交审核并正式发布后启用。</p>
      </div>

      <template v-else>
        <div v-if="view" class="my-rank">
          <div class="my-rank-top">
            <span>我的名次</span>
            <b v-if="view.mine?.ranked">第 {{ view.mine.rank }} 名 · {{ def.fmt(view.mine.score) }}</b>
            <b v-else-if="view.mine">暂未上榜</b>
            <b v-else class="muted">{{ view.mineError }}</b>
          </div>
          <div v-if="canSyncLocal && localBest != null" class="my-rank-sync">
            <small>已有本地最佳 {{ def.fmt(localBest) }}</small>
            <button class="chip-btn" :disabled="syncing" @click="syncLocal">
              {{ syncing ? '提交中…' : '提交上榜' }}
            </button>
          </div>
          <p v-if="syncError" class="my-rank-err">{{ syncError }}</p>
        </div>

        <div class="panel rank-list">
          <p v-if="loading && !view" class="rank-tip">加载中…</p>
          <p v-else-if="error" class="rank-tip">{{ error }}</p>
          <template v-else-if="view">
            <p v-if="!view.list.length" class="rank-tip">还没有人上榜，来当第一名吧</p>
            <div v-for="it in view.list" :key="it.rank" class="rank-row" :class="{ top: it.rank <= 3 }">
              <span class="rank-no" :class="'r' + it.rank">{{ it.rank }}</span>
              <img class="avatar" :src="fixUrl(it.avatar)" alt="" referrerpolicy="no-referrer" loading="lazy" />
              <span class="rank-name">{{ it.nickname }}</span>
              <span class="rank-score">{{ def.fmt(it.score) }}</span>
            </div>
            <p v-if="view.total != null && view.list.length" class="rank-foot">共 {{ view.total }} 人参与</p>
          </template>
        </div>
      </template>
    </template>
  </div>
</template>
