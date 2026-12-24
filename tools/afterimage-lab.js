// Run the same movement, recording and collision code as the browser,
// with no rendering or clock. The optional argument uses lab URL syntax.
import { lab } from '../games/afterimage/lab.js'
import { move, steer, tune as C, wrap } from '../games/afterimage/motion.js'
import { start, step } from '../games/afterimage/run.js'

const params = new URLSearchParams(process.argv[2])
params.set('lab', '')
const options = { ...lab(params), pickups: false, empty: false, invulnerable: false }
const limit = 360
function play(control) {
  const g = start(options)
  while (!g.dead && g.tick < limit * C.hz) {
    control(g.p, g.tick, g.board, g)
    step(g)
  }
  return g.frame / C.hz
}
function paces(a, b, seed = 0) {
  let next = 0
  return (p, t, board) => {
    if (t !== next) return
    let aim = null
    if (seed) {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
      next += 22 + (seed % 129)
      aim = { x: ((seed % 997) / 997) * board.width, y: ((seed % 991) / 991) * board.height }
    } else next += p.held ? b : a
    steer(p, !p.held, aim)
  }
}
// Follow a clockwise circuit between four points just inside the walls.
// Recalculate every 100 ms, with no knowledge of historical positions.
function perimeter(inset) {
  let i = 0
  return (p, t, b) => {
    if (t % 12) return
    function point() {
      return {
        x: i === 1 || i === 2 ? b.width - inset : inset,
        y: i > 1 ? b.height - inset : inset,
      }
    }
    let aim = point()
    if (Math.hypot(p.x - aim.x, p.y - aim.y) < 66) {
      i = (i + 1) % 4
      aim = point()
    }
    const error = wrap(Math.atan2(aim.y - p.y, aim.x - p.x) - p.a)
    steer(p, options.mode === 'C' || error > 0, aim)
  }
}
// Measure survival when choosing between two inputs using a short
// lookahead. This runs only in Node and never controls a live game.
function anticipate(window, seed) {
  const q = {}
  return (p, t, b, g) => {
    if (t % 25) return
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    const preferred = seed % 5 === 0 ? !p.held : p.held
    let best = -Infinity,
      choice
    for (const held of [preferred, !preferred]) {
      const path = { ...p }
      steer(path, held)
      let clearance = 42 ** 2
      for (let i = 1; i <= window; i++) {
        move(path, b)
        if (i % 3) continue
        for (const c of g.copies) {
          if (t + i <= c.live) continue
          g.tape.read(t + i - c.delay, q)
          clearance = Math.min(clearance, (path.x - q.x) ** 2 + (path.y - q.y) ** 2)
        }
      }
      if (clearance > best) {
        best = clearance
        choice = held
      }
    }
    steer(p, choice)
  }
}
function report(label, times) {
  times.sort((a, b) => a - b)
  console.log(label, {
    runs: times.length,
    medianSeconds: times[Math.floor(times.length * 0.5)].toFixed(2),
    longestSeconds: times.at(-1).toFixed(2),
    survivedSixMinutes: times.filter((v) => v >= limit).length,
  })
}
console.log(
  'Afterimage',
  options.mode,
  options.shape || 'rounded',
  options.interval,
  '±',
  options.variation,
)
console.log(
  'Always held',
  play((p) => steer(p, true)),
  'Always released',
  play(() => {}),
)
report(
  'Perimeter',
  [29, 38, 46, 59, 64, 68].map((d) => play(perimeter(d))),
)
report(
  'Varying turns',
  Array.from({ length: 150 }, (_, i) => play(paces(0, 0, i + 11))),
)
if (options.mode === 'A')
  for (const horizon of [30, 60]) {
    report(
      horizon / C.hz + ' s lookahead',
      Array.from({ length: 10 }, (_, i) => play(anticipate(horizon, i + 83))),
    )
  }
const times = []
for (let a = 6; a <= 216; a += 6) for (let b = 6; b <= 216; b += 6) times.push(play(paces(a, b)))
report('Fixed rhythms', times)
