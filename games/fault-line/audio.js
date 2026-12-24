// Only local, licensed field recordings and one-shot effects (see
// sounds/credits.txt). Limit simultaneous voices and combine contacts.
export function mixer(state) {
  let ctx, bed, fx, loop
  const buffers = {},
    last = {}
  const files = ['timber', 'timber2', 'metal', 'snap', 'ground', 'splash', 'river']
  function levels() {
    if (!ctx) return
    const active = !document.hidden
    bed.gain.setTargetAtTime(active && state.ambient ? 0.04 : 0, ctx.currentTime, 0.08)
    fx.gain.setTargetAtTime(active && state.fx ? 0.65 : 0, ctx.currentTime, 0.02)
  }
  function unlock() {
    if (!window.AudioContext) return
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {})
      return
    }
    ctx = new AudioContext()
    bed = ctx.createGain()
    fx = ctx.createGain()
    bed.gain.value = fx.gain.value = 0
    bed.connect(ctx.destination)
    fx.connect(ctx.destination)
    levels()
    for (const name of files) {
      fetch('sounds/' + name + '.mp3')
        .then((response) => response.arrayBuffer())
        .then((data) => ctx.decodeAudioData(data))
        .then((buffer) => {
          if (name === 'river') {
            loop = ctx.createBufferSource()
            loop.buffer = buffer
            loop.loop = true
            loop.playbackRate.value = 0.76
            const distance = ctx.createBiquadFilter()
            distance.type = 'lowpass'
            distance.frequency.value = 550
            loop.connect(distance).connect(bed)
            loop.start()
          } else buffers[name] = buffer
        })
        .catch(() => {})
    }
  }
  function play(name, power = 1, rate = 1) {
    if (!ctx || !state.fx || !buffers[name] || document.hidden) return
    const t = ctx.currentTime
    if (t - (last[name] ?? -1) < (name === 'splash' ? 0.29 : 0.105)) return
    last[name] = t
    const voice = ctx.createBufferSource(),
      volume = ctx.createGain()
    voice.buffer = buffers[name]
    voice.playbackRate.value = rate
    volume.gain.value = Math.min(0.65, power * (name === 'splash' ? 0.13 : 0.4))
    voice.connect(volume).connect(fx)
    voice.start()
  }
  function event(e) {
    const type =
      e.type === 'water'
        ? 'splash'
        : e.type === 'ground'
          ? 'ground'
          : e.material === 'steel' || e.type === 'snap'
            ? 'metal'
            : e.type === 'break'
              ? 'snap'
              : e.id % 2
                ? 'timber'
                : 'timber2'
    play(type, Math.min(1.6, e.power * 0.72), 0.84 + 0.035 * (e.id % 8) - 0.095 * e.power)
  }
  document.addEventListener('visibilitychange', levels)
  return { unlock, event, play, levels }
}
