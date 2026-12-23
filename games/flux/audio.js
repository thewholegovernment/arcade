// Small, short-lived envelopes. Two low oscillators follow descent speed.
let ctx,
  master,
  air,
  last = -1
export let muted = false
try {
  muted = localStorage.arcadeAudio === 'off'
} catch {}
export function unlock() {
  if (!window.AudioContext) return
  if (!ctx) {
    ctx = new AudioContext()
    master = ctx.createGain()
    master.gain.value = muted ? 0 : 0.52
    master.connect(ctx.destination)
    air = ctx.createGain()
    air.gain.value = 0
    air.connect(master)
    for (const f of [65.406, 98.15]) {
      const o = ctx.createOscillator()
      o.frequency.value = f
      o.connect(air)
      o.start()
    }
  }
  if (ctx.state === 'suspended') ctx.resume()
}
export function toggle() {
  muted = !muted
  try {
    localStorage.arcadeAudio = muted ? 'off' : 'on'
  } catch {}
  if (ctx) master.gain.setTargetAtTime(muted ? 0 : 0.52, ctx.currentTime, 0.022)
}
function note(freq, to, vol, length, delay = 0, tone = 'sine') {
  const t = ctx.currentTime + delay
  const o = ctx.createOscillator(),
    e = ctx.createGain()
  o.type = tone
  o.frequency.setValueAtTime(freq, t)
  o.frequency.exponentialRampToValueAtTime(to, t + length)
  e.gain.setValueAtTime(0, t)
  e.gain.linearRampToValueAtTime(vol, t + 0.004)
  e.gain.exponentialRampToValueAtTime(0.0001, t + length)
  o.connect(e).connect(master)
  o.start(t)
  o.stop(t + length + 0.01)
}
export function airspeed(speed) {
  if (ctx) air.gain.setTargetAtTime(Math.max(0, speed) * 0.000074, ctx.currentTime, 0.13)
}
export function sound(kind, power = 1) {
  if (!ctx || muted) return
  if (
    ['bounce', 'damage', 'shatter', 'end'].includes(kind) &&
    navigator.vibrate &&
    navigator.userActivation?.hasBeenActive
  ) {
    navigator.vibrate(kind === 'end' ? 57 : kind === 'shatter' ? 24 : 9)
  }
  switch (kind) {
    case 'lock':
      note(250, 76, 0.17, 0.23)
      note(1703, 1420, 0.08, 0.133)
      note(830, 880, 0.084, 0.26, 0.012)
      break
    case 'flow':
      note(410, 94, 0.126, 0.32)
      note(210, 470, 0.076, 0.16, 0.048)
      break
    case 'splash':
      note(158, 64, 0.08, 0.23)
      note(720, 1260, 0.034, 0.093, 0.044)
      break
    case 'bounce':
      note(142, 45, 0.34 * power, 0.34)
      note(392 + 155 * power, 384, 0.138 * power, 0.59)
      note(1180, 1080, 0.054 * power, 0.26, 0, 'triangle')
      break
    case 'shatter':
      note(165, 45, 0.29, 0.4)
      for (let i = 0; i < 11; i++)
        note(1260 + 211 * i, 650 + 271 * i, 0.048, 0.23 + i * 0.02, i * 0.016, 'triangle')
      break
    case 'damage':
      note(183, 49, 0.089, 0.18, 0, 'triangle')
      break
    case 'merge':
      note(488, 970, 0.124, 0.18)
      break
    case 'points':
      if (ctx.currentTime - last < 0.16) return
      last = ctx.currentTime
      note(659, 659, 0.055, 0.48)
      note(988, 988, 0.043, 0.52, 0.092)
      break
    case 'machine':
      note(250, 93, 0.046, 0.25, 0, 'triangle')
      break
    case 'end':
      note(296, 58, 0.22, 0.84, 0, 'triangle')
      note(147, 36, 0.27, 1.12, 0.03)
      note(440, 190, 0.082, 0.9, 0.09)
  }
}
