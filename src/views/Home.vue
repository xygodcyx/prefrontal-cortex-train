<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import Icon from '@/components/Icon.vue'
import GameTile from '@/components/GameTile.vue'
import UserCard from '@/components/UserCard.vue'
import { categories, games } from '@/games'
import { icons } from '@/core/icons'
import { allRecords, store, toggleSound } from '@/core/store'
import { bestOf, fmtScore, lastVariantRecords, playedToday, streak } from '@/core/records'
import { totalRunsCount } from '@/core/level'
import { dayKey } from '@/core/utils'
import { play } from '@/core/sound'
import { getToy } from '@/core/toy'
import type { GameMeta } from '@/core/types'

const hasToy = !!getToy()

const today = dayKey(Date.now())
const all = computed(() => allRecords())
const totalRuns = computed(() => totalRunsCount())
const todayCount = computed(() => all.value.filter(r => dayKey(r.t) === today).length)

const greeting = (() => {
  const hr = new Date().getHours()
  if (hr < 6) return '夜深了，注意休息'
  if (hr < 11) return '早上好'
  if (hr < 14) return '中午好'
  if (hr < 18) return '下午好'
  return '晚上好'
})()

/** 今日推荐：按日期确定性地从每个分类各选一个 */
const daily = (() => {
  let s = 0
  for (const ch of today) s = (s * 31 + ch.charCodeAt(0)) >>> 0
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0), s / 4294967296)
  return categories.map(c => {
    const list = games.filter(g => g.cat === c.id)
    return list[Math.floor(rnd() * list.length)]
  })
})()
const dailyDone = computed(() => daily.filter(g => playedToday(g.id)).length)

function bestLine(g: GameMeta) {
  const { vk, recs } = lastVariantRecords(g)
  return recs.length ? fmtScore(g, bestOf(g, recs), vk) : ''
}

function onSound() {
  toggleSound()
  if (store.prefs.sound) play('tap')
}
</script>

<template>
  <div class="page home">
    <header class="topbar">
      <div class="brand">
        <p>{{ greeting }}</p>
        <h1>前额叶训练</h1>
      </div>
      <div class="top-actions">
        <button class="icon-btn" aria-label="声音" @click="onSound">
          <Icon :d="store.prefs.sound ? icons.soundOn : icons.soundOff" />
        </button>
        <RouterLink v-if="hasToy" class="icon-btn" to="/rank" aria-label="排行榜"><Icon :d="icons.trophy" /></RouterLink>
        <RouterLink class="icon-btn" to="/stats" aria-label="训练记录"><Icon :d="icons.chart" /></RouterLink>
      </div>
    </header>

    <UserCard />

    <section class="summary">
      <div class="sum-item"><b>{{ streak() }}</b><span>连续天数</span></div>
      <div class="sum-item"><b>{{ todayCount }}</b><span>今日训练</span></div>
      <div class="sum-item"><b>{{ totalRuns }}</b><span>累计次数</span></div>
    </section>

    <section>
      <div class="section-title">
        <div class="section-head">
          <span class="section-idx">TODAY</span>
          <span class="name">今日推荐</span>
        </div>
        <small>已完成 {{ dailyDone }}/{{ daily.length }}</small>
      </div>
      <div class="daily">
        <RouterLink
          v-for="g in daily"
          :key="g.id"
          :to="`/g/${g.id}`"
          class="daily-item"
          :class="{ done: playedToday(g.id) }"
        >
          <GameTile :game="g" size="sm" />
          <span>{{ g.name }}</span>
          <i v-if="playedToday(g.id)" class="daily-check"><Icon :d="icons.check" /></i>
        </RouterLink>
      </div>
    </section>

    <section v-for="(cat, ci) in categories" :key="cat.id">
      <div class="section-title">
        <div class="section-head">
          <span class="section-idx">0{{ ci + 1 }}</span>
          <span class="name">{{ cat.name }}</span>
        </div>
        <small>{{ cat.desc }}</small>
      </div>
      <div class="grid">
        <RouterLink
          v-for="g in games.filter(x => x.cat === cat.id)"
          :key="g.id"
          :to="`/g/${g.id}`"
          class="card"
          :style="{ '--c': g.color }"
        >
          <div class="card-top">
            <GameTile :game="g" />
            <span class="card-go"><Icon :d="icons.chev" /></span>
          </div>
          <div class="card-body">
            <h3>{{ g.name }}</h3>
            <p class="tag">{{ g.tag }}</p>
          </div>
          <p v-if="bestLine(g)" class="best">最佳 <b>{{ bestLine(g) }}</b></p>
          <p v-else class="best muted">未训练</p>
        </RouterLink>
      </div>
    </section>

    <footer class="foot">每天 10–15 分钟，坚持比强度更重要 · {{ hasToy ? '登录后记录自动同步到账号' : '数据仅保存在本机' }}</footer>
  </div>
</template>
