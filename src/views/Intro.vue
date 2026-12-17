<script setup lang="ts">
import { computed, reactive } from 'vue'
import { useRouter } from 'vue-router'
import Icon from '@/components/Icon.vue'
import GameTile from '@/components/GameTile.vue'
import { categories, gameById } from '@/games'
import { icons } from '@/core/icons'
import { bestOf, getSettings, saveSettings, scoreSpec, variantKey, variantRecords } from '@/core/records'
import type { SettingValue } from '@/core/types'
import { goBack } from '@/router'

const props = defineProps<{ id: string }>()
const router = useRouter()
const game = gameById[props.id]
const settings = reactive(getSettings(game))
const catName = categories.find(c => c.id === game.cat)?.name

const recs = computed(() => variantRecords(game, variantKey(game, settings)))
const spec = computed(() => scoreSpec(game, settings))
const best = computed(() => bestOf(game, recs.value, variantKey(game, settings)))
const last = computed(() => (recs.value.length ? recs.value[recs.value.length - 1].s : null))

function choose(key: string, v: SettingValue) {
  settings[key] = v
  saveSettings(game, settings)
}
const isOn = (key: string, v: SettingValue) => String(settings[key]) === String(v)
</script>

<template>
  <div class="page narrow intro" :style="{ '--c': game.color }">
    <header class="subbar">
      <button class="icon-btn" aria-label="返回" @click="goBack('/')"><Icon :d="icons.back" /></button>
      <span class="subbar-title">{{ catName }}</span>
      <span class="icon-btn ghost" />
    </header>

    <div class="hero">
      <GameTile :game="game" size="lg" />
      <h2>{{ game.name }}</h2>
      <p class="hero-tag">{{ game.tag }}</p>
      <div class="chips"><span v-for="s in game.skills" :key="s" class="chip">{{ s }}</span></div>
    </div>

    <div class="panel"><p class="desc">{{ game.desc }}</p></div>

    <div class="panel">
      <h4>玩法</h4>
      <ol class="rules"><li v-for="r in game.rules" :key="r">{{ r }}</li></ol>
    </div>

    <div v-if="game.settings.length" class="panel">
      <h4>设置</h4>
      <div v-for="opt in game.settings" :key="opt.key" class="setting">
        <label>{{ opt.label }}</label>
        <div class="seg">
          <button
            v-for="[v, l] in opt.options"
            :key="String(v)"
            :class="{ on: isOn(opt.key, v) }"
            @click="choose(opt.key, v)"
          >
            {{ l }}
          </button>
        </div>
      </div>
    </div>

    <div class="panel">
      <h4>当前设置记录</h4>
      <div class="best-box">
        <div><b>{{ best == null ? '—' : spec.fmt(best) }}</b><span>最佳{{ spec.unit ? `（${spec.unit}）` : '' }}</span></div>
        <div><b>{{ last == null ? '—' : spec.fmt(last) }}</b><span>上次</span></div>
        <div><b>{{ recs.length }}</b><span>训练次数</span></div>
      </div>
    </div>

    <div class="start-bar">
      <button class="btn" @click="router.push(`/g/${game.id}/play`)">开始训练</button>
    </div>
  </div>
</template>
