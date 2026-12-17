<script setup lang="ts">
import type { GameMeta } from '@/core/types'
import Icon from './Icon.vue'

defineProps<{ game: GameMeta; size?: 'sm' | 'lg' }>()
</script>

<template>
  <div class="tile" :class="size" :style="{ background: game.color }">
    <Icon :d="game.icon" />
  </div>
</template>
