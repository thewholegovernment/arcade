import { tune as C, arena, player, move, inside } from './motion.js'
import { recording, impact } from './recording.js'

// Each offset is fixed for the entire run. Jitter the absolute entry
// time, so the count still reaches n by exactly 5n seconds.
// Offsets distributed across an early-entry window. The opening schedule
// was tested against repeated turns and figure eights at different tempos.
// Later entries use a deterministic hash, independent of movement.
// The numbers below are fractions of the entry window, in 114ths.
const lead = [
  0, 47, 68, 4, 40, 70, 52, 112, 12, 108, 4, 70, 18, 2, 22, 84, 104, 96, 24, 50, 114, 78, 112, 92,
  88, 84, 46, 114, 98, 28, 36, 22, 16, 84, 18, 0, 24, 99, 105, 30, 95, 85, 73, 44,
]
export function delayFor(index, interval = C.interval, variation = C.variation) {
  const phase =
    index <= lead.length
      ? lead[index - 1] / 114
      : index % 8 === 0
        ? 0
        : ((Math.imul(index, 0x9e3779b1) ^ Math.imul(index * index, 0x85ebca6b)) >>> 0) / 4294967296
  return Math.round((index * interval - Math.min(variation, interval * 0.2) * phase) * C.hz)
}
function copy(g) {
  const index = g.copies.length + 1
  const delay = delayFor(index, g.options.interval, g.options.variation)
  return { index, delay, live: delay + Math.ceil(C.grace * C.hz), close: false, extended: false }
}
export function start(options = {}) {
  const board = arena(options.shape)
  const p = player(board, options)
  const tape = recording(p.speed)
  tape.write(p)
  const g = {
    board,
    options,
    p,
    tape,
    copies: [],
    tick: 0,
    frame: 0,
    dead: null,
    scratch: { p: {}, q: {} },
    near: -Infinity,
    bounce: null,
    bonus: 0,
    pickup: null,
    collected: -Infinity,
    random: options.seed ?? 43,
  }
  g.next = copy(g)
  return g
}
function random(g) {
  g.random = (Math.imul(1664525, g.random) + 1013904223) >>> 0
  return g.random / 4294967296
}

function prize(g) {
  const b = g.board,
    p = g.p
  if (!g.pickup) {
    if (g.tick < C.firstPickup * C.hz || g.tick - g.collected < C.respawn * C.hz) return
    for (let j = 0; j < 16; j++) {
      const x = 30 + random(g) * (b.width - 60),
        y = 30 + random(g) * (b.height - 60)
      if (inside(b, x, y, 19) && Math.hypot(x - p.x, y - p.y) > b.width * 0.43) {
        g.pickup = { x, y, born: g.tick }
        break
      }
    }
  } else if ((g.pickup.x - p.x) ** 2 + (g.pickup.y - p.y) ** 2 < C.pickup ** 2) {
    g.bonus++
    g.collected = g.tick
    g.lastPickup = g.pickup
    g.pickup = null
  }
}

export function step(g) {
  if (g.dead) return
  const t = ++g.tick
  const bounce = move(g.p, g.board)
  if (bounce) {
    bounce.tick = t
    g.bounce = bounce
  }
  g.tape.write(g.p, bounce)
  g.frame = t
  if (g.options.empty) return
  if (t === g.next.delay) {
    g.copies.push(g.next)
    g.next = copy(g)
  }
  const radius = C.hit * 2
  const reach = (radius + (2 * g.p.speed) / C.hz) ** 2
  let earliest = Infinity
  for (const echo of g.copies) {
    const q = g.tape.read(t - echo.delay, g.scratch.q)
    const d = (q.x - g.p.x) ** 2 + (q.y - g.p.y) ** 2
    if (t <= echo.live) {
      // A head about to solidify right on the player gives one final
      // flashing warning. The finite extension cannot be chained.
      if (t === echo.live && !echo.extended && d < C.near ** 2) {
        echo.live += Math.round(C.extraGrace * C.hz)
        echo.extended = true
      }
      continue
    }
    if (d <= reach && !g.options.invulnerable) {
      const f = impact(g.tape, t, echo.delay, radius, g.scratch)
      if (f < earliest) {
        earliest = f
        g.dead = echo
      }
    }
    if (d < C.near * C.near) echo.close = true
    else if (echo.close) {
      if (t - g.near > 0.72 * C.hz) g.near = t
      echo.close = false
    }
  }
  if (g.dead) g.frame = t - 1 + earliest
  else if (g.options.pickups !== false) prize(g)
}
