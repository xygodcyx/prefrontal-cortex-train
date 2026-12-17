<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  state: number[][]
  caps: number[]
  colors: string[]
  sel?: number | null
  small?: boolean
  dense?: boolean
}>()
const emit = defineEmits<{ tap: [peg: number] }>()
const pegEls: HTMLElement[] = []
const vars = computed(() => ({ '--pegs': props.caps.length, '--maxcap': Math.max(...props.caps) }))

/** 供父组件触发抖动反馈 */
function shake(p: number) {
  const el = pegEls[p]
  if (!el) return
  el.classList.remove('shake')
  void el.offsetWidth
  el.classList.add('shake')
}
defineExpose({ shake })

function onTap(p: number) {
  if (!props.small) emit('tap', p)
}
</script>

<template>
  <div class="lt-board" :class="[small ? 'small' : 'main', { dense }]" :style="vars">
    <div
      v-for="(peg, p) in state"
      :key="p"
      :ref="el => { if (el) pegEls[p] = el as HTMLElement }"
      class="lt-peg"
      :class="{ sel: !small && sel === p }"
      @pointerdown.prevent="onTap(p)"
    >
      <div class="lt-pole" :style="{ height: `calc(var(--b) * ${caps[p]} + 10px)` }" />
      <div
        v-for="(ball, k) in peg"
        :key="ball"
        class="lt-ball"
        :class="{ lifted: !small && sel === p && k === peg.length - 1 }"
        :style="{ background: colors[ball] }"
      />
    </div>
    <div class="lt-base" />
  </div>
</template>
