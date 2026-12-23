// The endpoints play complementary voices in A major pentatonic. Higher
// chain counts move the pair up the scale without changing their timbres.
const lines = [
  [7, 7, 9, 12, 9, 12, 16, 14, 12],
  [0, 0, 2, 4, 7, 9, 12, 9, 7],
]
const hz = (semitones) => 220 * 2 ** (semitones / 12)
const volume = 0.56
let ctx, master, bow, breath
let lastTap = -1,
  lastFrame = -1,
  previous = 0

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
    master = ctx.createGain()
    master.gain.value = volume
    master.connect(ctx.destination)
    breath = ctx.createGain()
    breath.gain.value = 0
    breath.connect(master)
    bow = ctx.createOscillator()
    bow.connect(breath)
    bow.start()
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
  if (ctx) master.gain.setTargetAtTime(muted ? 0 : volume, ctx.currentTime, 0.008)
}

// One decaying partial. A very short pitch sweep supplies the initial bite.
function partial(f, level, duration, bend = 1, delay = 0) {
  const t = ctx.currentTime + delay
  const wave = ctx.createOscillator()
  const env = ctx.createGain()
  wave.connect(env).connect(master)
  wave.frequency.setValueAtTime(f * bend, t)
  wave.frequency.exponentialRampToValueAtTime(f, t + duration * 0.16)
  env.gain.setValueAtTime(0, t)
  env.gain.linearRampToValueAtTime(level, t + 0.004)
  env.gain.exponentialRampToValueAtTime(0.0001, t + duration)
  wave.start(t)
  wave.stop(t + duration + 0.005)
}

export function pluck(index, stretch, chain) {
  if (!ctx || muted) return
  const f = hz(lines[index][Math.min(8, chain)])
  const strength = 0.4 + 0.6 * Math.min(1, (ctx.currentTime - lastTap) / 0.13)
  lastTap = ctx.currentTime
  const length = 0.39 + 0.48 * stretch
  partial(f, 0.2 * strength, length, 1.014)
  partial(f * 2.004, strength * (index ? 0.047 : 0.075), length * 0.64, 1.023)
  partial(f * 4, 0.034 * strength, 0.072, 1.36)
  if (stretch > 0.1) partial(f * 0.5, strength * stretch * 0.17, length, 1.22)
  if (chain >= 3) partial(f * 1.5, strength * 0.051, 0.65, 1, 0.086)
}

export function collect(value) {
  if (!ctx || muted) return
  partial(hz(19), 0.099, 0.35, 0.97)
  partial(hz(24), 0.091, 0.49, 1, 0.058)
  if (value > 1) partial(hz(28), 0.065, 0.55, 1, 0.116)
}

export function death() {
  silence()
  if (!ctx || muted) return
  partial(110, 0.31, 0.67, 2.65)
  partial(55, 0.24, 0.51, 1.4)
  partial(165, 0.13, 0.48, 3.2, 0.048)
}

// Only the rising half of a stretch excites the sustained oscillator.
// Holding a constant extension or leaving gameplay lets it fade to zero.
export function follow(stretch, speed) {
  if (!ctx || muted) return
  const t = ctx.currentTime
  const dt = t - lastFrame
  if (dt < 1 / 60) return
  const rise = Math.min(1, Math.max(0, (stretch - previous) / dt))
  previous = stretch
  lastFrame = t
  bow.frequency.setTargetAtTime(110 * (1 + stretch) ** 2, t, 0.05)
  breath.gain.setTargetAtTime(0.042 * rise * speed, t, rise ? 0.045 : 0.095)
}

export function silence() {
  if (lastFrame < 0) return
  previous = 0
  lastFrame = -1
  breath.gain.setTargetAtTime(0, ctx.currentTime, 0.018)
}
