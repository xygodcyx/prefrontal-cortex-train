<script setup lang="ts">
import type { GameMeta } from '@/core/types'
import { tint } from '@/core/utils'
import Icon from './Icon.vue'

defineProps<{ game: GameMeta; size?: 'sm' | 'lg' }>()
</script>

<template>
  <div class="tile" :class="size" :style="{ background: tint(game.color, 0.13), color: game.color }">
    <Icon :d="game.icon" />
  </div>
</template>
