import { C, bound, cos, sin, hypot, stable } from './tuning.js'

// Each surface is a rounded beam. Motion is measured relative to its initial pose.
export function beam(x, y, X, Y, type = 'rail', r = 8, motion = null) {
  const length = hypot(X - x, Y - y)
  const a = stable(Math.atan2(Y - y, X - x))
  return {
    x: (x + X) / 2,
    y: (y + Y) / 2,
    h: length * 0.5,
    a,
    c: cos(a),
    s: sin(a),
    ox: (x + X) / 2,
    oy: (y + Y) / 2,
    angle: a,
    vx: 0,
    w: 0,
    motion,
    type,
    r,
    broken: false,
  }
}
export function motor(m, t) {
  const { rate, phase, turn = 0, travel = 0 } = m.motion
  const a = t * rate + phase
  m.x = m.ox + travel * cos(a)
  m.vx = -travel * rate * sin(a)
  m.a = m.angle + turn * cos(a)
  m.w = -turn * rate * sin(a)
  m.c = cos(m.a)
  m.s = sin(m.a)
}
export function generator(seed) {
  let state = seed >>> 0
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return state / 4294967296
  }
}
export function section(name, y, parts = [], drops = []) {
  return { name, y, parts, drops, scored: false, damaged: false, bounced: false }
}
// Each module spans the shaft, with clear air both above and below.
// The opening sequence is identical on every run. Later rolls use the
// projected line of travel to orient ramps and place optional recoveries.
const lessons = ['kick', 'throat', 'glass', 'forge', 'sieve', 'fork', 'swing', 'press', 'mill']
const bag = [
  'kick',
  'throat',
  'glass',
  'forge',
  'sieve',
  'fork',
  'swing',
  'press',
  'switch',
  'cascade',
  'furnace',
  'breath',
  'mill',
  'bank',
  'bypass',
]
function choose(g, hard, low) {
  if (g.count < lessons.length) return lessons[g.count]
  if (low && !g.recent.includes('breath')) return 'breath'
  if (g.count % 7 === 1 && !g.recent.includes('mill')) return 'mill'
  if (g.count % 5 === 0 && !g.recent.includes('forge')) return 'forge'
  const candidates = bag.filter(
    (name) =>
      !g.recent.includes(name) &&
      (hard > 0.25 || !['furnace', 'cascade', 'bypass'].includes(name)) &&
      (name !== 'breath' || g.count % 4 === 1) &&
      (name !== 'press' || !g.recent.includes('furnace')),
  )
  return candidates[Math.floor(g.random() * candidates.length)]
}

function build(g) {
  const y = g.next,
    n = g.count,
    random = g.random,
    hard = bound((n - 4) / 32, 0, 1)
  const low = (g.solid ? g.units : g.fluid.length) < 13
  const name = choose(g, hard, low)
  const s = section(name, y)
  const drift = g.vx * bound((y - g.y) / Math.max(200, g.vy), 0, 0.9)
  const aim = bound(g.x + drift, 55, 305)
  const flip = n < 4 ? n === 3 : aim > 180 !== random() < 0.22
  const X = (x) => (flip ? 360 - x : x)
  function bar(x, dy, end, bottom, type, r, motion) {
    const part = beam(X(x), y + dy, X(end), y + bottom, type, r, motion)
    s.parts.push(part)
    return part
  }
  function drop(x, dy) {
    s.drops.push({ x: X(x), y: y + dy, taken: false })
  }
  function throat(x, dy, gap = 19) {
    const d = gap / 2 + 8
    bar(0, dy, x - d, dy + 92, 'drain')
    bar(x + d, dy + 92, 360, dy, 'drain')
    s.exit = X(x)
  }

  let h = 0
  switch (name) {
    case 'kick':
      bar(0, 0, n ? 235 : 212, 84)
      drop(286, 69)
      h = 95
      break
    case 'throat': {
      const x = n === 1 ? 180 : 140 + random() * 80
      throat(x, 0)
      drop(x, 154)
      h = 126
      break
    }
    case 'glass':
      bar(0, 0, 278, 82, 'glass', 6)
      drop(151, 101)
      h = 106
      break
    case 'forge':
      bar(0, 0, 274, 113, 'heat', 10)
      drop(297, 42)
      h = 125
      break
    case 'sieve':
      bar(0, 0, 248, 83, 'grate', 7)
      bar(360, 195, 147, 277, 'glass', 6)
      drop(95, 177)
      h = 282
      break
    case 'fork': {
      const x = bound(X(aim), 120, 226)
      bar(x, 0, x - 32, 56, 'rail', 7)
      bar(x, 0, x + 32, 56, 'rail', 7)
      bar(0, 154, 139, 230, 'drain')
      bar(221, 230, 360, 154, 'drain')
      drop(x - 66, 80)
      drop(x + 66, 80)
      h = 241
      break
    }
    case 'swing': {
      const phase = random() * Math.PI * 2
      bar(91, 60, 269, 60, 'rotor', 9, { rate: 1.75 + hard * 1.1, turn: 0.87, phase })
      bar(0, 217, 170, 287, 'heat')
      drop(288, 174)
      h = 295
      break
    }
    case 'press': {
      // The smallest opening still admits liquid. A closed press is a
      // funnel, with sloping top faces to keep either phase moving.
      const rate = 1.52 + hard * 1.1,
        phase = random() * Math.PI * 2
      const travel = flip ? -29 : 29
      bar(-37, 0, 128, 86, 'piston', 14, { rate, phase, travel })
      bar(232, 86, 397, 0, 'piston', 14, { rate, phase, travel: -travel })
      drop(180, 170)
      h = 180
      break
    }
    case 'switch':
      bar(0, 0, 164, 75, 'grate')
      bar(171, 77, 360, 0, 'glass', 6)
      bar(0, 198, 195, 285, 'heat', 9)
      drop(270, 202)
      drop(256, 237)
      h = 287
      break
    case 'cascade':
      throat(142 + random() * 75, 0)
      bar(360, 313, 89, 390, 'glass', 6)
      drop(107, 457)
      h = 419
      break
    case 'furnace':
      bar(0, 0, 235, 91, 'heat', 10)
      bar(360, 212, 109, 316, 'heat', 10)
      drop(65, 280)
      h = 331
      break
    case 'mill':
      // Rigid bodies get caught in the rollers. Liquid can pour between them.
      bar(0, 0, 360, 0, 'mill', 11)
      drop(180, 86)
      if (n > 8) {
        bar(0, 274 - 62 * hard, 267, 366 - 62 * hard, 'heat', 9)
        h = 375 - 62 * hard
      } else h = 95
      break
    case 'bank':
      // A concave bank flattens at the lip to launch the solid sphere.
      for (let i = 0; i < 6; i++) {
        const heightAt = (t) => 158 * (2 * t - t * t)
        bar(i * 40, heightAt(i / 6), i * 40 + 40, heightAt((i + 1) / 6), 'bank')
      }
      drop(308, 183)
      drop(312, 219)
      h = 227
      break
    case 'bypass':
      // Either pour down the left or aim a solid launch at the far pane.
      bar(0, 0, 193, 81, 'grate', 7)
      bar(0, 285, 176, 285, 'mill', 11)
      bar(202, 285, 360, 246, 'glass', 6)
      drop(267, 353)
      drop(286, 390)
      h = 400
      break
    case 'breath':
      for (let i = 0; i < 5; i++) drop(bound(X(aim) + sin(i * 0.8) * 23, 38, 322), i * 38)
      h = 145
      break
  }
  s.end = y + h
  s.index = n
  g.recent.push(name)
  if (g.recent.length > 3) g.recent.shift()
  g.next += h + (n < 4 ? 300 : 300 - 72 * hard + random() * 92)
  g.count++
  g.sections.push(s)
}

export function feed(g) {
  while (g.sections.length && g.sections[0].end < g.y - C.retain) g.sections.shift()
  while (g.next < g.y + C.lookAhead) build(g)
}
