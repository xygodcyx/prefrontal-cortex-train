<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useGame } from '@/core/game'
import { flash, range, shuffle } from '@/core/utils'

const g = useGame()
const n = Number(g.settings.size)
const total = n * n
const shuffleMode = g.settings.mode === 'shuffle'

const nums = ref<number[]>(shuffle(range(1, total)))
const cellEls: HTMLElement[] = []
let next = 1
let errors = 0
const t0 = g.now()

const elapsed = () => (g.now() - t0) / 1000

function updHud() {
  g.hud([
    ['下一个', next],
    ['用时', elapsed().toFixed(1)],
    ['错误', errors],
  ])
}

function tap(i: number) {
  const el = cellEls[i]
  if (nums.value[i] === next) {
    g.sound('tap')
    flash(el, 'ok')
    next++
    if (next > total) return done()
    if (shuffleMode) nums.value = shuffle(nums.value)
  } else {
    errors++
    g.sound('bad')
    g.vibrate(30)
    flash(el, 'err')
  }
  updHud()
}

function done() {
  const time = elapsed()
  const per = time / total
  const note =
    per <= 0.6 ? '非常出色！注意力高度集中，视觉搜索效率极高。'
    : per <= 0.9 ? '很好！可以尝试更大的方格或「每步打乱」模式。'
    : per <= 1.3 ? '不错，保持视线在中心、用余光搜索，速度还能提升。'
    : '继续加油！每天练习几组，进步会很明显。'
  g.finish({
    score: Math.round(time * 100) / 100,
    details: [
      ['用时', time.toFixed(2) + ' 秒'],
      ['错误', errors + ' 次'],
      ['平均每格', per.toFixed(2) + ' 秒'],
      ['格子数', String(total)],
    ],
    note,
  })
}

onMounted(() => {
  updHud()
  g.every(100, updHud)
})
</script>

<template>
  <div class="schulte" :style="{ '--n': n }">
    <button
      v-for="(v, i) in nums"
      :key="i"
      :ref="el => { if (el) cellEls[i] = el as HTMLElement }"
      class="s-cell"
      @pointerdown.prevent="tap(i)"
    >
      {{ v }}
    </button>
  </div>
</template>
