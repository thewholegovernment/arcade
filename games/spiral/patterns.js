import { tune as C, clamp, orbit, move, omega } from './physics.js'

// A motif is a phrase of encounters, in the order the particle will
// overtake them. Mirroring exchanges the two radial lanes.
const lessons = [
  ['in', 'out', 'in', 'out'],
  ['fork', 'in', 'slot', 'out'],
  ['with', 'against', 'with', 'against'],
  ['crescent', 'out', 'bow', 'in'],
  ['eye', 'slot', 'eye', 'fork'],
  ['coil', 'out', 'coilBack', 'in'],
  ['iris', 'chase', 'iris', 'fork'],
  ['tide', 'in', 'ebb', 'out'],
]
const repertoire = [
  ['with', 'against', 'with', 'against'],
  ['in', 'slot', 'out', 'slot', 'in'],
  ['eye', 'iris', 'iris', 'eye'],
  ['bow', 'fork', 'crescent', 'fork'],
  ['coil', 'coilBack', 'slot'],
  ['tide', 'ebb', 'chase'],
  ['chase', 'against', 'fork', 'with'],
  ['iris', 'coil', 'iris', 'coilBack'],
  ['out', 'in', 'out', 'in', 'fork'],
]
export function sequence(seed = 1) {
  let state = seed | 0,
    id = 0,
    index = 0,
    phrase = -1,
    last = -1,
    mirror = false,
    notes = []
  function rand() {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return state / 4294967296
  }
  return () => {
    if (index === notes.length) {
      index = 0
      phrase++
      if (lessons[phrase]) notes = lessons[phrase]
      else {
        last = (last + 1 + Math.floor(rand() * (repertoire.length - 1))) % repertoire.length
        notes = repertoire[last]
      }
      mirror = phrase >= 2 && rand() < 0.5
    }
    const name = notes[index++]
    const k = clamp(id / C.ramp)
    const jitter = (rand() - 0.5) * 13 * k
    const lane = (x) => (mirror ? C.inner + C.outer - x : x) + jitter
    const spin = 0.21 + 0.16 * k
    const inner = lane(78),
      outer = lane(137),
      mid = lane(107)
    const o = {
      name,
      id: id++,
      spin: 0,
      sweep: 0,
      goal: mid,
      end: mid,
      kind: 'gate',
      gap: C.opening + 23 * (1 - k),
      walls: [],
      phase: rand() * 6.28,
      spacing: C.firstGap + (C.lastGap - C.firstGap) * Math.sqrt(k) + (0.5 - rand()) * 0.22 * k,
    }
    switch (name) {
      case 'in':
      case 'out':
      case 'with':
      case 'against': {
        const low = name === 'in' || name === 'with'
        o.goal = low ? inner : outer
        o.side = o.goal < mid ? 'outer' : 'inner'
        o.spin = name === 'with' ? spin : name === 'against' ? -spin : 0
        o.gap = 2 * (27 + 11 * (1 - k))
        break
      }
      case 'slot':
        o.goal = mid + (rand() - 0.5) * 20
        break
      case 'fork':
        o.kind = 'bridge'
        o.goal = 65
        o.spin = k > 0.5 ? -spin * 0.45 : 0
        break
      case 'eye':
        o.kind = 'orb'
        o.goal = index > 1 ? outer : inner
        o.spin = index > 1 ? spin : -spin
        break
      case 'iris':
        o.kind = 'iris'
        o.sweep = 0.68
        o.gap += 5
        o.spin = index > 1 ? spin : -spin
        o.goal = mid + 9 * Math.cos(o.phase)
        break
      case 'bow':
      case 'crescent':
        o.kind = 'arc'
        o.goal = name === 'bow' ? outer : inner
        o.sweep = 0.84 + 0.36 * k
        o.spin = (name === 'bow' ? 1 : -1) * spin * 0.42
        break
      case 'chase':
        o.kind = 'channel'
        o.spin = spin
        o.sweep = 1.55
        o.gap += 7
        break
      case 'coil':
      case 'coilBack':
        o.kind = 'channel'
        o.goal = lane(name === 'coil' ? 130 : 85)
        o.end = lane(name === 'coil' ? 85 : 130)
        o.sweep = 1.58
        o.spin = k < 0.78 ? 0 : index % 2 ? -0.17 : 0.17
        o.gap = 62
        break
      case 'tide':
      case 'ebb':
        o.kind = 'tide'
        o.spin = name === 'ebb' ? -0.16 : 0.16
        o.sweep = 1.48
        o.goal = (name === 'ebb' ? outer : inner) > 107 ? 146 : 69
        break
    }
    if (o.kind !== 'channel') o.end = o.goal
    return o
  }
}

// Calculate the angle needed to reverse and reach the next lane with a
// small radial margin. Use the live velocity on entry and adverse velocity
// for future transitions. Bound the work independently of the run length.
export function transfer(r, v, target, spin) {
  const p = orbit()
  p.r = r
  p.v = v
  p.w = omega(r)
  const held = target < r
  for (let i = 0; i < 144; i++) {
    if (held ? p.r <= target + 10 : p.r >= target - 10) return p.arc - spin * i * C.dt
    move(p, held)
  }
  return p.arc
}
export function spacing(prev, next) {
  const inward = prev.end > next.goal
  const from = clamp(prev.end + (inward ? 22 : -22), C.inner, C.outer)
  const v = inward ? C.outSpeed : -C.inSpeed
  return Math.max(next.spacing, transfer(from, v, next.goal, next.spin) + 0.48)
}

// Angles in the queue are unwrapped. Do not insert a new counter-rotating
// spoke until even the slowest possible orbit has time to clear its neighbour.
export function populate(g) {
  if (g.time < C.warmup) return
  const o = g.pending
  const ahead = C.lookahead
  const prev = g.items.at(-1)
  if (prev) {
    const tail = prev.at + prev.sweep - g.p.arc
    const catchup = (Math.max(0, prev.spin - o.spin) * Math.max(0, tail)) / (C.omegaOut - prev.spin)
    if (tail + o.space + catchup > ahead) return
  }
  const entry = transfer(g.p.r, g.p.v, o.goal, o.spin)
  if (entry + 0.55 > ahead) return
  o.born = g.time
  o.at = g.p.arc + ahead
  g.items.push(o)
  g.pending = g.next()
  g.pending.space = spacing(o, g.pending)
}
