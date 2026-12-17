import { store } from './store'

export type SoundType = 'tap' | 'good' | 'bad' | 'tick' | 'go' | 'win'

type AC = AudioContext
let ac: AC | null = null

function ensure(): AC | null {
  if (!store.prefs.sound) return null
  try {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    ac = ac || new Ctor()
    if (ac.state === 'suspended') void ac.resume()
    return ac
  } catch {
    return null
  }
}

export function tone(freq: number, dur = 0.08, type: OscillatorType = 'sine', vol = 0.08, delay = 0) {
  const c = ensure()
  if (!c) return
  const o = c.createOscillator()
  const g = c.createGain()
  const t = c.currentTime + delay
  o.type = type
  o.frequency.value = freq
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g).connect(c.destination)
  o.start(t)
  o.stop(t + dur + 0.03)
}

export function play(type: SoundType) {
  switch (type) {
    case 'tap': return tone(620, 0.05, 'sine', 0.05)
    case 'good': return tone(880, 0.09, 'sine', 0.07)
    case 'bad': return tone(196, 0.18, 'triangle', 0.1)
    case 'tick': return tone(523, 0.08, 'sine', 0.06)
    case 'go': return tone(784, 0.14, 'sine', 0.07)
    case 'win':
      ;[523, 659, 784, 1047].forEach((f, i) => tone(f, 0.16, 'sine', 0.07, i * 0.09))
  }
}

/** 在用户手势中调用以解锁音频（iOS） */
export const unlockAudio = () => void ensure()

export function vibrate(ms: number) {
  try {
    navigator.vibrate?.(ms)
  } catch {
    /* ignore */
  }
}
