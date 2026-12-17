<script setup lang="ts">
import { computed } from 'vue'
import Icon from './Icon.vue'
import { icons } from '@/core/icons'
import { biliLevelStyle, profile, requestProfile } from '@/core/profile'
import { getGameLevel } from '@/core/level'
import { getToy } from '@/core/toy'

const hasToy = !!getToy()
const lv = computed(() => getGameLevel())
const biliStyle = computed(() => {
  if (profile.level === undefined) return { background: '#fb7299', color: '#141414' }
  const s = biliLevelStyle(profile.level)
  return { background: s.bg, color: s.fg }
})
</script>

<template>
  <section class="user-card">
    <div class="u-avatar">
      <img v-if="profile.loaded && profile.avatar" :src="profile.avatar" alt="" referrerpolicy="no-referrer" />
      <Icon v-else :d="icons.user" />
    </div>

    <div class="u-body">
      <div class="u-top">
        <b class="u-name">{{ profile.loaded ? profile.nickname : hasToy ? '点击同步 B站资料' : '训练者' }}</b>
        <button
          v-if="hasToy && !profile.loaded"
          class="u-auth-btn"
          :disabled="profile.loading"
          @click="requestProfile"
        >
          {{ profile.loading ? '获取中…' : '显示B站信息' }}
        </button>
        <span v-else class="u-xp">{{ lv.xp }}/{{ lv.nextXp }} XP</span>
      </div>

      <div class="u-badges">
        <span v-if="profile.loaded" class="u-badge bili" :style="biliStyle">
          <Icon :d="icons.bili" />
          <span>{{ profile.level !== undefined ? `LV${profile.level}` : 'B站' }}</span>
        </span>
        <span class="u-badge game">
          <Icon :d="icons.bolt" />
          <span>Lv.{{ lv.level }} {{ lv.title }}</span>
        </span>
        <span v-if="hasToy && !profile.loaded" class="u-xp">{{ lv.xp }}/{{ lv.nextXp }} XP</span>
      </div>

      <div class="u-prog" :aria-label="`训练经验 ${lv.pct}%`">
        <div class="u-prog-bar" :style="{ width: lv.pct + '%' }" />
      </div>

      <p v-if="profile.error" class="u-err">{{ profile.error }}</p>
    </div>
  </section>
</template>
