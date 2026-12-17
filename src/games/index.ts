import type { Category, GameMeta } from '@/core/types'
import Schulte from './Schulte.vue'
import Stroop from './Stroop.vue'
import GoNoGo from './GoNoGo.vue'
import Flanker from './Flanker.vue'
import Sequence from './Sequence.vue'
import NBack from './NBack.vue'
import Mot from './Mot.vue'
import TaskSwitch from './TaskSwitch.vue'
import Hanoi from './Hanoi.vue'
import London from './London.vue'

export const categories: Category[] = [
  { id: 'attention', name: '注意与抑制', desc: '专注 · 抗干扰 · 控制冲动' },
  { id: 'memory', name: '工作记忆', desc: '保持 · 更新 · 追踪信息' },
  { id: 'flex', name: '灵活与规划', desc: '切换规则 · 提前计划' },
]

type Def = Omit<GameMeta, 'fmt' | 'countdown' | 'skills'> & Partial<Pick<GameMeta, 'fmt' | 'countdown' | 'skills'>>
const def = (g: Def): GameMeta => ({ fmt: s => String(s), countdown: true, skills: [], ...g })

const sec = (s: number) => s.toFixed(1)

export const games: GameMeta[] = [
  /* ---------------- 注意与抑制 ---------------- */
  def({
    id: 'schulte',
    name: '舒尔特方格',
    tag: '注意广度 · 视觉搜索',
    cat: 'attention',
    color: '#60a5fa',
    icon: '<rect x="3.5" y="3.5" width="17" height="17" rx="3"/><path d="M9.2 3.5v17M14.8 3.5v17M3.5 9.2h17M3.5 14.8h17"/>',
    desc: '在打乱的方格中按顺序找出数字。经典的注意力训练方法，能提升注意集中、视觉搜索速度与周边视野。',
    skills: ['注意集中', '视觉搜索', '视野广度'],
    rules: [
      '按 1、2、3… 的顺序依次点击所有数字',
      '视线尽量停留在方格中心，用余光去搜索',
      '用时越短越好，点错会记录错误次数',
      '「每步打乱」模式下每点对一次，数字就会重新洗牌',
    ],
    settings: [
      { key: 'size', label: '方格', options: [[3, '3×3'], [4, '4×4'], [5, '5×5'], [6, '6×6'], [7, '7×7']], def: 5 },
      { key: 'mode', label: '模式', options: [['std', '标准'], ['shuffle', '每步打乱']], def: 'std' },
    ],
    better: 'low',
    unit: '秒',
    fmt: sec,
    component: Schulte,
  }),
  def({
    id: 'stroop',
    name: '色卡冲突',
    tag: 'Stroop · 冲突抑制',
    cat: 'attention',
    color: '#ff6b6b',
    icon: '<path d="M5 20L12 4l7 16M7.6 14h8.8"/>',
    desc: '文字的意思和它的颜色常常不一致，例如用蓝色写的“红”。你需要压制自动阅读的冲动，只按规则作答——这正是前额叶抑制控制的核心。',
    skills: ['抑制控制', '选择性注意', '冲突监控'],
    rules: [
      '屏幕中央会出现一个颜色字，例如用蓝色写的“红”',
      '标准模式：选择字的「颜色」，忽略字义',
      '混合模式：根据上方提示，选择「颜色」或「字义」',
      '又快又准得分越高，单题超过 3 秒视为超时',
    ],
    settings: [
      { key: 'rule', label: '规则', options: [['ink', '选颜色'], ['mix', '混合规则']], def: 'ink' },
      { key: 'count', label: '题数', options: [[20, '20 题'], [30, '30 题'], [50, '50 题']], def: 30 },
    ],
    better: 'high',
    unit: '分',
    component: Stroop,
  }),
  def({
    id: 'gonogo',
    name: 'Go / No-Go',
    tag: '反应抑制 · 冲动控制',
    cat: 'attention',
    color: '#4ade80',
    icon: '<rect x="7.5" y="2.5" width="9" height="19" rx="4.5"/><circle cx="12" cy="7.5" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="12" cy="16.5" r="1.5"/>',
    desc: '看到绿色圆形就尽快点击，看到红色方块要忍住不点。快速反应形成的惯性会让你很想“顺手”点下去，练的就是踩刹车的能力。',
    skills: ['反应抑制', '冲动控制', '持续注意'],
    rules: [
      '出现绿色圆形 ●：尽快点击屏幕',
      '出现红色方块 ■：不要点击，等待它消失',
      '刺激只显示很短时间，需要保持专注',
      '电脑可使用空格键作答',
    ],
    settings: [
      { key: 'count', label: '次数', options: [[30, '30 次'], [50, '50 次'], [80, '80 次']], def: 50 },
      { key: 'speed', label: '速度', options: [['normal', '标准'], ['fast', '快速']], def: 'normal' },
    ],
    better: 'high',
    unit: '分',
    component: GoNoGo,
  }),
  def({
    id: 'flanker',
    name: '侧翼干扰',
    tag: 'Flanker · 抗干扰',
    cat: 'attention',
    color: '#fbbf24',
    icon: '<path d="M6 8l-4 4 4 4M10.5 8l4 4-4 4M22 8l-4 4 4 4"/>',
    desc: '一排箭头中只看正中间那个的方向，两侧的箭头可能与它相反。训练在干扰信息中聚焦目标的能力。',
    skills: ['选择性注意', '干扰抑制'],
    rules: [
      '屏幕上会出现一排 5 个箭头',
      '只判断「正中间」箭头的方向，点击左或右',
      '两侧箭头可能和中间方向相反，不要被带偏',
      '电脑可使用 ← → 方向键作答',
    ],
    settings: [
      { key: 'count', label: '题数', options: [[30, '30 题'], [50, '50 题']], def: 30 },
      { key: 'mode', label: '时限', options: [['std', '标准'], ['timed', '限时 1 秒']], def: 'std' },
    ],
    better: 'high',
    unit: '分',
    component: Flanker,
  }),

  /* ---------------- 工作记忆 ---------------- */
  def({
    id: 'sequence',
    name: '序列记忆',
    tag: '视空间记忆广度',
    cat: 'memory',
    color: '#c084fc',
    icon: '<circle cx="6" cy="6" r="2.2"/><circle cx="18" cy="6" r="2.2"/><circle cx="12" cy="18" r="2.2"/><path d="M8.2 6h7.6M16.9 8l-3.8 8"/>',
    desc: '方块会按顺序依次亮起，记住它们并按顺序复现。每成功一次序列就会变长，测试并锻炼你的视空间工作记忆。',
    skills: ['工作记忆', '视空间记忆', '序列加工'],
    rules: [
      '观看方块依次亮起的顺序',
      '亮完后按相同顺序点击（倒序模式则从最后一个开始）',
      '每成功一轮，序列长度 +1',
      '共有 2 次失误机会，成绩为成功记住的最长长度',
    ],
    settings: [
      { key: 'grid', label: '网格', options: [[3, '3×3'], [4, '4×4']], def: 3 },
      { key: 'order', label: '顺序', options: [['fwd', '正序'], ['rev', '倒序']], def: 'fwd' },
      { key: 'speed', label: '速度', options: [['normal', '标准'], ['fast', '快速']], def: 'normal' },
    ],
    better: 'high',
    unit: '个',
    component: Sequence,
  }),
  def({
    id: 'nback',
    name: 'N-Back',
    tag: '工作记忆更新',
    cat: 'memory',
    color: '#f472b6',
    icon: '<path d="M4 18V6l8 12V6"/><path d="M20 8.5l-3.5 3.5 3.5 3.5"/>',
    desc: '判断当前刺激是否与 N 步之前的相同。需要不断记住新信息、丢弃旧信息，是研究最多的工作记忆训练范式之一。',
    skills: ['工作记忆', '信息更新', '持续注意'],
    rules: [
      '方格中会依次出现亮块（位置）或字母',
      '如果当前刺激与 N 步之前的相同，就点击对应按钮',
      '例如 2-Back：A → B → A，第三个与两步前相同',
      '双重模式需同时追踪位置与字母；电脑可用 A / L 键',
    ],
    settings: [
      { key: 'n', label: 'N 值', options: [[1, '1'], [2, '2'], [3, '3'], [4, '4']], def: 2 },
      { key: 'mode', label: '模式', options: [['pos', '位置'], ['letter', '字母'], ['dual', '双重']], def: 'pos' },
      { key: 'speed', label: '节奏', options: [['normal', '标准 3s'], ['fast', '快速 2.2s']], def: 'normal' },
    ],
    better: 'high',
    unit: '%',
    component: NBack,
  }),
  def({
    id: 'mot',
    name: '动态追踪',
    tag: '多目标追踪 MOT',
    cat: 'memory',
    color: '#38bdf8',
    icon: '<circle cx="15.5" cy="9" r="4"/><circle cx="7" cy="17" r="2.5"/><path d="M3 7.5h5M2.5 11h4.5M11 19.5h3"/>',
    desc: '记住几个高亮的小球，它们会和其它小球混在一起随机运动。运动停止后找出它们。锻炼注意分配与动态信息的保持。',
    skills: ['注意分配', '动态追踪', '工作记忆'],
    rules: [
      '开始时有几个小球会高亮闪烁，记住它们',
      '随后所有小球变成相同颜色并随机移动',
      '停止后，点出你追踪的那几个小球',
      '共 5 轮，成绩为总体正确率',
    ],
    settings: [
      { key: 'targets', label: '目标数', options: [[2, '2 个'], [3, '3 个'], [4, '4 个'], [5, '5 个']], def: 3 },
      { key: 'speed', label: '速度', options: [['slow', '慢'], ['mid', '中'], ['fast', '快']], def: 'mid' },
    ],
    better: 'high',
    unit: '%',
    component: Mot,
  }),

  /* ---------------- 灵活与规划 ---------------- */
  def({
    id: 'switch',
    name: '任务切换',
    tag: '认知灵活性',
    cat: 'flex',
    color: '#2dd4bf',
    icon: '<path d="M4 8h14l-4-4M20 16H6l4 4"/>',
    desc: '数字出现在上半区就判断奇偶，出现在下半区就判断大小。规则不断变换，训练大脑在不同任务间快速切换的能力。',
    skills: ['认知灵活性', '规则切换', '执行控制'],
    rules: [
      '数字出现在「上方蓝区」：判断奇数还是偶数',
      '数字出现在「下方橙区」：判断小于 5 还是大于 5',
      '左键 = 奇数 / 小于5，右键 = 偶数 / 大于5',
      '结果中的「切换代价」越小，说明切换越灵活',
    ],
    settings: [
      { key: 'count', label: '题数', options: [[24, '24 题'], [40, '40 题']], def: 24 },
      { key: 'order', label: '切换', options: [['random', '随机'], ['alt', '每两题交替']], def: 'random' },
    ],
    better: 'high',
    unit: '分',
    component: TaskSwitch,
  }),
  def({
    id: 'hanoi',
    name: '汉诺塔',
    tag: '规划 · 递归思维',
    cat: 'flex',
    color: '#fb923c',
    icon: '<path d="M3 20h18M12 20V4"/><rect x="6.5" y="14" width="11" height="3" rx="1.5"/><rect x="8.5" y="9.5" width="7" height="3" rx="1.5"/>',
    desc: '把所有圆盘移到目标柱子上。一次只能移动一个，且大盘不能压在小盘上。考验提前规划与目标拆解的能力。「随机残局」模式下圆盘初始位置与目标柱都随机生成，每题都不一样，无法靠背步骤通关。',
    skills: ['计划能力', '问题解决', '目标管理'],
    rules: [
      '点击一根柱子拿起最上面的圆盘，再点击目标柱子放下',
      '大圆盘不能放在小圆盘上面',
      '经典：整座塔从最左移到最右，最少 2ⁿ−1 步，成绩为用时',
      '随机残局：圆盘随机分布，叠到标有「目标」的柱子上；每局 3 题，成绩为平均步数效率',
    ],
    settings: [
      { key: 'disks', label: '层数', options: [[3, '3 层'], [4, '4 层'], [5, '5 层'], [6, '6 层'], [7, '7 层']], def: 4 },
      { key: 'mode', label: '模式', options: [['classic', '经典'], ['random', '随机残局']], def: 'classic' },
    ],
    better: 'low',
    unit: '秒',
    fmt: sec,
    scoreFor: s => (s.mode === 'random' ? { better: 'high', unit: '%', fmt: String } : {}),
    countdown: false,
    component: Hanoi,
  }),
  def({
    id: 'london',
    name: '伦敦塔',
    tag: '规划 · 前瞻思维',
    cat: 'flex',
    color: '#818cf8',
    icon: '<path d="M3 20h18M6 20V8M12 20v-8M18 20v-4"/><circle cx="6" cy="16.5" r="2"/><circle cx="6" cy="11.5" r="2"/><circle cx="12" cy="16.5" r="2"/>',
    desc: '神经心理学中评估前额叶规划功能的经典任务。用最少的步数把球摆成目标样子，先想好再动手！题目由程序从完整状态空间中按难度生成，做过的题不会重复出现，直到整个题库完成一轮。',
    skills: ['计划能力', '前瞻思维', '工作记忆'],
    rules: [
      '上方为目标状态，下方为当前状态',
      '点击柱子拿起最上面的球，再点击另一根柱子放下',
      '每根柱子容量不同（柱子越短放得越少）；简单～困难为 3 球、容量 3/2/1',
      '专家难度为 4 球、容量 4/3/2，最少需要 7～10 步',
      '成绩为平均效率（最少步数 / 实际步数）',
    ],
    settings: [
      { key: 'level', label: '难度', options: [['easy', '简单'], ['mid', '中等'], ['hard', '困难'], ['expert', '专家']], def: 'mid' },
      { key: 'count', label: '题数', options: [[5, '5 题'], [10, '10 题']], def: 5 },
    ],
    better: 'high',
    unit: '%',
    countdown: false,
    component: London,
  }),
]

export const gameById: Record<string, GameMeta> = Object.fromEntries(games.map(g => [g.id, g]))
