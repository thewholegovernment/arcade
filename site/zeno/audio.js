let ctx, bus, hum
export let muted = false
try {
  muted = localStorage.arcadeAudio === 'off'
} catch {}

export function unlock() {
  if (!window.AudioContext) return
  if (!ctx) {
    ctx = new AudioContext()
    bus = ctx.createGain()
    bus.gain.value = muted ? 0 : 0.58
    bus.connect(ctx.destination)
    hum = ctx.createGain()
    hum.gain.value = 0
    hum.connect(bus)
    for (const hz of [73.42, 110, 220.4]) {
      const osc = ctx.createOscillator()
      osc.frequency.value = hz
      osc.connect(hum)
      osc.start()
    }
  }
  if (ctx.state === 'suspended') ctx.resume()
}
export function toggle() {
  muted = !muted
  if (ctx) bus.gain.setTargetAtTime(muted ? 0 : 0.58, ctx.currentTime, 0.025)
  try {
    localStorage.arcadeAudio = muted ? 'off' : 'on'
  } catch {}
}
function note(hz, vol, duration, end = hz, delay = 0) {
  if (!ctx || muted) return
  const osc = ctx.createOscillator(),
    env = ctx.createGain(),
    t = ctx.currentTime + delay
  osc.connect(env).connect(bus)
  osc.frequency.setValueAtTime(hz, t)
  osc.frequency.exponentialRampToValueAtTime(end, t + duration)
  env.gain.setValueAtTime(0, t)
  env.gain.linearRampToValueAtTime(vol, t + 0.012)
  env.gain.exponentialRampToValueAtTime(0.0001, t + duration)
  osc.start(t)
  osc.stop(t + duration + 0.02)
}
export function field(active) {
  if (!ctx) return
  hum.gain.setTargetAtTime(active ? 0.051 : 0, ctx.currentTime, 0.06)
  if (active) {
    note(784, 0.12, 0.53, 146)
    note(220, 0.12, 0.4, 110)
  } else note(294, 0.086, 0.46, 880)
}
export function impact(power) {
  const f = power > 155 ? 440 : 659
  note(f, 0.12, 0.54)
  note(f * 2, 0.052, 0.31)
  note(112, 0.13, 0.18, 85)
}
export const tick = () => {
  note(760, 0.028, 0.06, 380)
  note(146.8, 0.048, 0.7)
}
export const lost = () => note(164, 0.14, 0.43, 62)
export const won = () =>
  [293.66, 440, 587.33, 739.99, 880].forEach((f, i) => note(f, 0.15, 1.5, f, i * 0.102))
