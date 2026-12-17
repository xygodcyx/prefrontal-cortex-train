<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import Icon from '@/components/Icon.vue'
import GameTile from '@/components/GameTile.vue'
import UserCard from '@/components/UserCard.vue'
import { games } from '@/games'
import { icons } from '@/core/icons'
import { allRecords, clearRecords, getRecords } from '@/core/store'
import { bestOf, labelFromKey, lastVariantRecords, scoreSpec, streak, trainingDays } from '@/core/records'
import { totalRunsCount } from '@/core/level'
import { dayKey } from '@/core/utils'
import { cloud, clearCloudRecords } from '@/core/cloud'
import { getToy } from '@/core/toy'
import type { GameMeta, RecordItem } from '@/core/types'
import { goBack } from '@/router'

const hasToy = !!getToy()
const syncText = computed(() => {
  if (cloud.busy) return '正在同步…'
  if (cloud.problem === 'preview') return '预览模式暂不写入云端，正式发布后自动同步'
  if (cloud.enabled) return cloud.problem ? '同步失败，稍后会自动重试' : '已同步到哔哩哔哩账号'
  if (cloud.problem === 'not_logged_in') return '登录后可在多台设备间同步记录'
  return '暂时无法同步，记录保存在本机'
})

const all = computed(() => allRecords())
const totalRuns = computed(() => totalRunsCount())
const trainDays = computed(() => trainingDays().size)

const week = computed(() => {
  const days: { label: string; n: number }[] = []
  for (let i = 6; i >= 0; i--) {
    const d = new Date()
    d.setDate(d.getDate() - i)
    const k = dayKey(d)
    days.push({
      label: i === 0 ? '今天' : '周' + '日一二三四五六'[d.getDay()],
      n: all.value.filter(r => dayKey(r.t) === k).length,
    })
  }
  return days
})
const weekMax = computed(() => Math.max(1, ...week.value.map(d => d.n)))

const rows = computed(() =>
  games.map(g => {
    const total = getRecords(g.id).length
    const { vk, recs } = lastVariantRecords(g)
    return { g, total, vk, recs, best: bestOf(g, recs), spec: scoreSpec(g, vk) }
  }),
)

/** 迷你趋势线：向上 = 进步 */
function spark(g: GameMeta, recs: RecordItem[]) {
  const W = 72, H = 28, P = 3
  const list = recs.slice(-12)
  const vals = list.map(r => r.s)
  const mn = Math.min(...vals), mx = Math.max(...vals)
  const pts = vals.map((v, i) => {
    const x = list.length === 1 ? W / 2 : P + (i * (W - 2 * P)) / (list.length - 1)
    let k = mx === mn ? 0.5 : (v - mn) / (mx - mn)
    if (recs.length && scoreSpec(g, recs[0].v).better === 'low') k = 1 - k
    return [x, H - P - k * (H - 2 * P)] as const
  })
  const last = pts[pts.length - 1]
  return { W, H, points: pts.map(p => p.join(',')).join(' '), last }
}

function onClear() {
  if (confirm('确定清除所有训练记录吗？此操作不可恢复。')) {
    clearRecords()
    void clearCloudRecords()
  }
}
</script>

<template>
  <div class="page narrow">
    <header class="subbar">
      <button class="icon-btn" aria-label="返回" @click="goBack('/')"><Icon :d="icons.back" /></button>
      <span class="subbar-title">训练记录</span>
      <span class="icon-btn ghost" />
    </header>

    <UserCard />

    <section class="summary">
      <div class="sum-item"><b>{{ streak() }}</b><span>连续天数</span></div>
      <div class="sum-item"><b>{{ trainDays }}</b><span>训练天数</span></div>
      <div class="sum-item"><b>{{ totalRuns }}</b><span>累计次数</span></div>
    </section>

    <div class="panel" style="margin-top: 14px">
      <h4>近 7 天</h4>
      <div class="week">
        <div v-for="d in week" :key="d.label" class="bar-col">
          <em>{{ d.n || '' }}</em>
          <div class="bar-track"><div class="bar" :style="{ height: (d.n / weekMax) * 100 + '%' }" /></div>
          <span>{{ d.label }}</span>
        </div>
      </div>
    </div>

    <div class="panel rows">
      <h4>各项成绩（最近一次设置）</h4>
      <RouterLink v-for="r in rows" :key="r.g.id" :to="`/g/${r.g.id}`" class="row">
        <GameTile :game="r.g" size="sm" />
        <div class="row-main">
          <b>{{ r.g.name }}</b>
          <small v-if="r.total">{{ labelFromKey(r.g, r.vk) }} · 共 {{ r.total }} 次</small>
          <small v-else>尚未训练</small>
        </div>
        <template v-if="r.total">
          <span class="spark">
            <svg :viewBox="`0 0 ${spark(r.g, r.recs).W} ${spark(r.g, r.recs).H}`" width="72" height="28">
              <polyline
                :points="spark(r.g, r.recs).points"
                fill="none"
                stroke="currentColor"
                stroke-width="2.2"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
              <circle
                :cx="spark(r.g, r.recs).last[0]"
                :cy="spark(r.g, r.recs).last[1]"
                r="3.5"
                :fill="r.g.color"
                stroke="currentColor"
                stroke-width="1.5"
              />
            </svg>
          </span>
          <div class="row-best">
            <b>{{ r.best == null ? '—' : r.spec.fmt(r.best) }}</b>
            <small>最佳{{ r.spec.unit ? ' · ' + r.spec.unit : '' }}</small>
          </div>
        </template>
        <span v-else class="row-go"><Icon :d="icons.chev" /></span>
      </RouterLink>
    </div>

    <p v-if="hasToy" class="sync-line">{{ syncText }}</p>
    <button class="text-btn" @click="onClear">清除全部记录</button>
  </div>
</template>
