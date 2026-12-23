// A glassy string glides from G3 to C4 against a steady C. Touches,
// revolutions and gates pick out different registers of C minor pentatonic.
const hz = (step) => 130.813 * 2 ** (step / 12)
const touchNotes = [7, 10, 12, 15, 19, 22, 24]
const bass = [0, -5, -2, -7]
const melody = [15, 19, 22, 24, 17, 22, 19, 27, 24, 19, 17, 12]

let ctx, mix, pedal, string, overtone
let previous = 0.5,
  update = -1,
  tap = -1,
  prize = -1,
  beat = -1

export let muted = false
try {
  muted = localStorage.arcadeAudio === 'off'
} catch {}

export function unlock() {
  const Audio = window.AudioContext || window.webkitAudioContext
  if (muted || !Audio) return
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

function voice(f, time) {
  if (!mix) {
    mix = ctx.createGain()
    mix.gain.value = 0.55
    mix.connect(ctx.destination)
  }
  const wave = ctx.createOscillator()
  const level = ctx.createGain()
  wave.frequency.value = f
  level.gain.value = 0
  wave.connect(level).connect(mix)
  wave.start(time)
  return { wave, gain: level.gain }
}

// The sound swells with radial speed. The second partial brightens slowly
// over a run, beating against the fundamental as the orbit tightens.
export function follow(inward, turns) {
  if (!ctx || muted) return
  const t = ctx.currentTime
  const dt = t - update
  if (dt < 1 / 60) return
  const pitch = hz(7 + 5 * inward)
  if (!string) {
    pedal = voice(hz(0), t)
    string = voice(pitch, t)
    overtone = voice(2 * pitch, t)
    previous = inward
  }
  const speed = Math.min(1, Math.abs(inward - previous) / dt)
  const phase = 0.5 + 0.5 * Math.cos(turns * Math.PI * 2)
  const rise = Math.min(1, turns / 18)
  pedal.gain.setTargetAtTime(0.023 + phase * 0.01, t, 0.17)
  string.wave.frequency.setTargetAtTime(pitch, t, 0.046)
  string.gain.setTargetAtTime(0.036 + speed * 0.027, t, 0.065)
  overtone.wave.frequency.setTargetAtTime(pitch * 2 + 0.6 + inward, t, 0.055)
  overtone.gain.setTargetAtTime(0.006 + inward * 0.007 + speed * 0.01 + rise * 0.009, t, 0.09)
  previous = inward
  update = t
}

// Short pitch envelopes model a struck surface. Schedule the tails on
// the audio clock so the rhythm survives an occasional late video frame.
function note(f, gain, duration, bend = 1, delay = 0) {
  const t = ctx.currentTime + delay
  const v = voice(f * bend, t)
  v.wave.frequency.setValueAtTime(f * bend, t)
  v.wave.frequency.exponentialRampToValueAtTime(f, t + duration * 0.24)
  v.gain.setValueAtTime(0, t)
  v.gain.linearRampToValueAtTime(gain, t + 0.007)
  v.gain.exponentialRampToValueAtTime(0.0001, t + duration)
  v.wave.stop(t + duration + 0.01)
}

export function reversal(held) {
  if (!ctx || muted) return
  const dt = ctx.currentTime - tap
  if (dt < 0.06) return
  tap = ctx.currentTime
  const f = hz(touchNotes[Math.round(previous * 4) + (held ? 2 : 0)])
  const level = (held ? 0.105 : 0.08) * Math.min(1, dt / 0.135)
  note(f, level, 0.39, held ? 0.94 : 1.065)
  note(f * 2.012, level * 0.29, 0.16, held ? 0.85 : 1.14)
}

export function gate(streak) {
  if (!ctx || muted || ctx.currentTime - prize < 0.12) return
  prize = ctx.currentTime
  const f = hz(melody[Math.max(0, streak - 1) % melody.length])
  note(f, 0.16, 0.86, 1.008)
  note(2.005 * f, 0.043, 0.38, 1.02)
  note(f * 0.5, 0.072, 0.82, 1, 0.075)
  if (streak >= 3) note(f, 0.045, 0.53, 1, 0.184)
}

export function lap(count) {
  if (!ctx || muted || ctx.currentTime - beat < 0.6) return
  beat = ctx.currentTime
  const f = hz(bass[Math.max(0, count - 1) % bass.length])
  note(f, 0.198, 0.94, 1.5)
  note(f * 2, 0.086, 0.82, 1.012, 0.035)
  note(f * 3, 0.049, 0.88, 1, 0.105)
}

export function silence() {
  if (!mix) return
  // Fade the whole instrument, including any scheduled echoes. Resume on
  // a fresh gain node so a quick retry cannot bring back the old notes.
  const t = ctx.currentTime
  mix.gain.setValueAtTime(mix.gain.value, t)
  mix.gain.linearRampToValueAtTime(0, t + 0.025)
  if (string) {
    pedal.wave.stop(t + 0.03)
    string.wave.stop(t + 0.03)
    overtone.wave.stop(t + 0.03)
  }
  mix = pedal = string = overtone = null
  update = tap = prize = beat = -1
  previous = 0.5
}

export function death() {
  silence()
  if (!ctx || muted) return
  note(hz(0), 0.21, 0.51, 2.3)
  note(hz(-12), 0.23, 0.65, 1.6)
  note(hz(7), 0.12, 0.46, 2.9, 0.035)
}
