<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useGame } from '@/core/game'
import { flash, fmtPct, pick, range, shuffle } from '@/core/utils'

type Ch = 'pos' | 'let'

const g = useGame()
const N = Number(g.settings.n)
const mode = String(g.settings.mode)
const T = g.settings.speed === 'fast' ? 2200 : 3000
const SHOW = 700
const usePos = mode !== 'letter'
const useLet = mode !== 'pos'
const channels: Ch[] = [...(usePos ? (['pos'] as Ch[]) : []), ...(useLet ? (['let'] as Ch[]) : [])]
const total = 20 + N

const POS = [0, 1, 2, 3, 5, 6, 7, 8] // 不使用中心格
const LETTERS = 'CHKLQRST'.split('')

/** 生成序列：约 30% 的位置为匹配（与 N 步前相同），其余保证不匹配 */
function genSeq<T>(pool: T[]): T[] {
  const eligible = range(N, total - 1)
  const matches = new Set(shuffle(eligible).slice(0, Math.round(eligible.length * 0.3)))
  const s: T[] = []
  for (let i = 0; i < total; i++) {
    if (matches.has(i)) s.push(s[i - N])
    else {
      let v: T
      do v = pick(pool)
      while (i >= N && v === s[i - N])
      s.push(v)
    }
  }
  return s
}
const seqs: Record<Ch, (number | string)[]> = {
  pos: usePos ? genSeq(POS) : [],
  let: useLet ? genSeq(LETTERS) : [],
}

const onCell = ref(-1)
const letter = ref('')
const hint = ref('')
const btnEls: Partial<Record<Ch, HTMLElement>> = {}

let i = -1
const resp: Record<Ch, boolean> = { pos: false, let: false }
const stats: Record<Ch, { hit: number; miss: number; fa: number }> = {
  pos: { hit: 0, miss: 0, fa: 0 },
  let: { hit: 0, miss: 0, fa: 0 },
}

const isMatch = (ch: Ch, j: number) => j >= N && seqs[ch][j] === seqs[ch][j - N]

function updHud() {
  g.hud([
    ['N', N],
    ['进度', `${Math.max(0, Math.min(i + 1, total))}/${total}`],
  ])
}

function step() {
  if (i >= 0) evaluate(i)
  i++
  if (i >= total) return done()
  resp.pos = resp.let = false
  if (usePos) onCell.value = seqs.pos[i] as number
  if (useLet) letter.value = seqs.let[i] as string
  g.after(SHOW, () => {
    onCell.value = -1
    letter.value = ''
  })
  hint.value = i < N ? `先记住前 ${N} 个（${i + 1}/${N}）` : `与 ${N} 步前相同就点击`
  updHud()
  g.after(T, step)
}

function evaluate(j: number) {
  for (const ch of channels) {
    if (isMatch(ch, j) && !resp[ch]) {
      stats[ch].miss++
      flash(btnEls[ch], 'miss')
    }
  }
}

function press(ch: Ch) {
  if (i < 0 || i >= total || resp[ch] || !channels.includes(ch)) return
  resp[ch] = true
  if (isMatch(ch, i)) {
    stats[ch].hit++
    flash(btnEls[ch], 'ok')
    g.sound('good')
  } else {
    stats[ch].fa++
    flash(btnEls[ch], 'err')
    g.sound('bad')
  }
}

function done() {
  let hit = 0, miss = 0, fa = 0
  for (const ch of channels) {
    hit += stats[ch].hit
    miss += stats[ch].miss
    fa += stats[ch].fa
  }
  const acc = hit + miss + fa ? hit / (hit + miss + fa) : 1
  const score = Math.round(acc * 100)
  const details: [string, string][] = [['正确率', fmtPct(acc)]]
  const name: Record<Ch, string> = { pos: '位置', let: '字母' }
  for (const ch of channels) {
    const s = stats[ch]
    details.push([`${name[ch]} 命中/漏/误`, `${s.hit} / ${s.miss} / ${s.fa}`])
  }
  details.push(['命中', String(hit)], ['误报', String(fa)])
  const note =
    score >= 80 ? (N < 4 ? `表现很棒！可以尝试提升到 ${N + 1}-Back。` : '顶尖水平！可以尝试双重模式或快速节奏。')
    : score >= 50 ? '继续保持当前难度，多练几轮会更稳定。'
    : N > 1 ? `有点吃力，可以先降到 ${N - 1}-Back 巩固一下。` : '慢慢来，先熟悉节奏，正确率会逐步提高。'
  g.finish({ score, details, note })
}

g.onKey(e => {
  const k = e.key.toLowerCase()
  if (k === 'a') press('pos')
  else if (k === 'l') press('let')
  else if (e.code === 'Space' && channels.length === 1) {
    e.preventDefault()
    press(channels[0])
  }
})
onMounted(() => {
  updHud()
  g.after(400, step)
})
</script>

<template>
  <div class="status">{{ hint }}</div>
  <div class="nb-grid">
    <div v-for="k in 9" :key="k" class="nb-cell" :class="{ center: k === 5, on: onCell === k - 1 }">
      <template v-if="k === 5">
        <span v-if="mode === 'letter'">{{ letter }}</span>
        <span v-else class="dot" />
      </template>
      <template v-else-if="mode === 'dual' && onCell === k - 1">{{ letter }}</template>
    </div>
  </div>
  <div class="nb-btns">
    <button
      v-if="usePos"
      :ref="el => { if (el) btnEls.pos = el as HTMLElement }"
      class="big-btn"
      @pointerdown.prevent="press('pos')"
    >
      位置相同<small>{{ channels.length > 1 ? 'A 键' : 'A / 空格' }}</small>
    </button>
    <button
      v-if="useLet"
      :ref="el => { if (el) btnEls.let = el as HTMLElement }"
      class="big-btn"
      @pointerdown.prevent="press('let')"
    >
      字母相同<small>{{ channels.length > 1 ? 'L 键' : 'L / 空格' }}</small>
    </button>
  </div>
</template>
