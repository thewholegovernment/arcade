// The two turn directions play a fifth and an octave above a quiet D.
const root = 146.832
const pitch = (n) => root * 2 ** (n / 12)
const note = (sign) => pitch(sign > 0 ? 12 : 7)
// A bass note and three melody steps for each group of motes.
const sequence = [
  [0, 24, 28, 31],
  [-3, 33, 31, 28],
  [-7, 26, 29, 33],
  [-5, 31, 26, 28],
]

let ctx, mix, drone, left, right
let lastBend = null
let attack = -1,
  pickup = -1

export let muted = false
try {
  muted = localStorage.arcadeAudio === 'off'
} catch {}

export function unlock() {
  const Audio = window.AudioContext || window.webkitAudioContext
  if (!Audio || muted) return
  if (!ctx) {
    try {
      ctx = new Audio({ latencyHint: 'interactive' })
    } catch {
      return
    }
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {})
}

export function toggle() {
  muted = !muted
  try {
    localStorage.arcadeAudio = muted ? 'off' : 'on'
  } catch {}
  if (muted) silence()
  else unlock()
}

function voice(frequency) {
  if (!mix) {
    mix = ctx.createGain()
    mix.gain.value = 0.55
    mix.connect(ctx.destination)
  }
  const wave = ctx.createOscillator()
  const level = ctx.createGain()
  wave.frequency.value = frequency
  level.gain.value = 0
  wave.connect(level).connect(mix)
  wave.start()
  return { wave, gain: level.gain }
}

// A detuned upper partial comes forward as the curve tightens.
function bow(sign) {
  const f = note(sign)
  return [voice(f), voice(f * 2 + sign * 1.15)]
}

function shape([body, shimmer], amount, t) {
  body.gain.setTargetAtTime(0.052 * amount, t, 0.04)
  shimmer.gain.setTargetAtTime(0.027 * amount * amount, t, 0.06)
}

export function follow(bend) {
  if (!ctx || muted || lastBend === bend) return
  const t = ctx.currentTime
  if (!drone) {
    drone = voice(root)
    drone.gain.setTargetAtTime(0.025, t, 0.21)
    left = bow(-1)
    right = bow(1)
  }
  lastBend = bend
  shape(left, Math.max(0, -bend), t)
  shape(right, Math.max(0, bend), t)
}

// Touch transients use short pitch sweeps. The delay is part of the
// audio envelope so a missed drawing frame cannot break the rhythm.
function ping(f, level, duration, from = 1, delay = 0) {
  const { wave, gain } = voice(f * from)
  const t = ctx.currentTime + delay
  wave.frequency.setValueAtTime(f * from, t)
  wave.frequency.exponentialRampToValueAtTime(f, t + duration * 0.2)
  gain.setValueAtTime(0, t)
  gain.linearRampToValueAtTime(level, t + 0.006)
  gain.exponentialRampToValueAtTime(0.0001, t + duration)
  wave.stop(t + duration + 0.005)
}

export function turn(sign) {
  if (!ctx || muted || ctx.currentTime - attack < 0.035) return
  attack = ctx.currentTime
  const f = note(sign)
  ping(f, 0.16, 0.38, 0.93)
  ping(f * 3.01, 0.048, 0.23, 1.035)
}

export function release(sign) {
  if (!ctx || muted || ctx.currentTime - attack < 0.065) return
  const f = note(sign)
  ping(f * 2, 0.072, 0.36, 1.012)
  ping(f * 4.01, 0.023, 0.23, 1, 0.028)
}

export function collect(streak) {
  if (!ctx || muted || ctx.currentTime - pickup < 0.04) return
  pickup = ctx.currentTime
  const i = Math.max(0, streak - 1)
  const chord = sequence[Math.floor(i / 3) % sequence.length]
  const f = pitch(chord[1 + (i % 3)])
  ping(pitch(chord[0]), 0.12, 0.8)
  ping(f, 0.142, 0.52, 0.978)
  ping(f * 2.005, 0.042, 0.4)
  ping(f, 0.032, 0.66, 1, 0.142)
}

export function silence() {
  if (!mix) return
  const t = ctx.currentTime
  mix.gain.setTargetAtTime(0, t, 0.012)
  if (drone) {
    for (const { wave } of [drone, ...left, ...right]) wave.stop(t + 0.1)
  }
  mix = drone = left = right = lastBend = null
  attack = pickup = -1
}

export function death() {
  silence()
  if (!ctx || muted) return
  ping(root, 0.24, 0.57, 2)
  ping(root / 2, 0.28, 0.86, 2.6)
  ping(note(-1), 0.12, 0.75, 1.25, 0.035)
}
