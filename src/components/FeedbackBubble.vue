<script setup lang="ts">
import type { FeedbackState } from '@/core/game'

defineProps<{ fb: FeedbackState }>()
</script>

<template>
  <div v-if="fb.n" :key="fb.n" class="fb show" :class="fb.ok ? 'ok' : 'bad'">
    {{ fb.ok ? '✓' : '✗' }}<template v-if="fb.text"> {{ fb.text }}</template>
  </div>
</template>
