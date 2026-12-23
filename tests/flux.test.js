import test from 'node:test'
import assert from 'node:assert/strict'
import { C, radius } from '../games/flux/tuning.js'
import { beam, section } from '../games/flux/course.js'
import { create, step, mass, depth } from '../games/flux/physics.js'

// Single-fixture chamber, with the same contacts, motor clocks and input
// transitions as the endless game. No camera, browser or random course.
const chamber = (parts, initial = {}) =>
  create(1, { x: 180, ...initial, sections: [section('lab', 0, parts)] })
function run(g, seconds, control) {
  for (let i = 0; i < Math.round(seconds / C.step) && !g.dead; i++) {
    step(g, typeof control === 'function' ? control(g, i) : control)
  }
  return g
}
const span = (g, key) => {
  const coords = g.fluid.map((p) => p[key])
  return Math.max(...coords) - Math.min(...coords) + C.unit * 2
}
const slot = () => [beam(0, 200, 162.5, 292, 'drain'), beam(197.5, 292, 360, 200, 'drain')]

test('FLUX · rapid transformations conserve mass and free-flight momentum', () => {
  const g = chamber([], { vx: 123, vy: 85 })
  run(g, 0.4, (_, i) => i % 2 === 0)
  assert.equal(mass(g), C.initial)
  assert.ok(Math.abs(g.vx - 123) < 0.001)
  assert.ok(Math.abs(g.vy - 85 - C.gravity * 0.4) < 0.001)
  assert.equal(g.score, depth(g))
})

test('FLUX · timing a hold can throw the sphere across the shaft or flatten the drop', () => {
  const ramp = () => chamber([beam(0, 246, 212, 330)], { x: 117 })
  const ball = run(ramp(), 1.18, true)
  const film = run(ramp(), 1.18, false)
  assert.ok(ball.vx > 160 && ball.vy < 0)
  assert.ok(film.vy > 0 && span(film, 'x') > radius(C.initial) * 3)
  run(ball, 0.5, true)
  run(film, 0.5, false)
  assert.ok(ball.x - film.x > 40)
  assert.equal(mass(film), C.initial)
})

test('FLUX · minimum and full-size spheres stop at the throat and can always melt out', () => {
  for (const n of [C.minimum, C.initial, C.maximum]) {
    for (const x of [35, 111, 180, 275, 319]) {
      const g = chamber(slot(), { x, vx: 130, mass: n })
      run(g, 2.5, true)
      assert.ok(g.y < 292)
      run(g, 3, false)
      assert.ok(g.y > 430)
      assert.equal(mass(g) + g.loose.length, n)
    }
  }
})

test('FLUX · pressing mid-slot defers a full sphere until it clears the lips', () => {
  const g = chamber(slot(), { y: 120, vy: 250 })
  while (g.y < 291 && g.time < 1) step(g, false)
  assert.ok(Math.abs(g.y - 292) < 4)
  let squeezed = false
  for (let i = 0; i < 160 && !g.solid; i++) {
    const y = g.y
    step(g, true)
    if (!g.solid) squeezed = true
    assert.ok(Math.abs(g.y - y) < 9)
  }
  assert.ok(squeezed && g.solid && g.y > 310)
  assert.equal(mass(g), C.initial)
})

test('FLUX · liquid splits around a wedge, rejoins and hardens below', () => {
  const g = chamber([beam(179, 220, 144, 282), beam(181, 220, 216, 282)])
  run(g, 1.48, false)
  assert.ok(span(g, 'x') > 90)
  assert.ok(g.fluid.every((p) => p.x < 169 || p.x > 191))
  run(g, 2, false)
  assert.ok(g.y > 420 && span(g, 'x') < 52)
  run(g, 0.3, true)
  assert.ok(g.solid)
  assert.equal(mass(g), C.initial)
})

test('FLUX · grate and thin glass distinguish phase and normal impact speed', () => {
  const grate = () => chamber([beam(0, 100, 360, 100, 'grate')])
  assert.ok(run(grate(), 1, true).y < 90)
  assert.ok(run(grate(), 1, false).y > 180)
  const glass = (vy) => chamber([beam(0, 100, 360, 100, 'glass', 4)], { y: 64, vy })
  const slow = run(glass(10), 0.49, true),
    fast = run(glass(305), 0.49, true),
    film = run(glass(305), 0.49, false)
  assert.ok(!slow.shattered && slow.y < 100)
  assert.ok(!film.shattered && film.y < 100)
  assert.ok(fast.shattered === 1 && fast.y > 195)
})

test('FLUX · high-speed separation leaves a recoverable, mass-conserving satellite', () => {
  const g = chamber([beam(0, 9800, 360, 9800)], { y: 9700, vy: 400 })
  run(g, 0.2, false)
  assert.ok(g.loose.length > 0)
  assert.equal(mass(g) + g.loose.length, C.initial)
  run(g, 1, true)
  assert.ok(g.recovered > 0 && !g.loose.length)
  assert.equal(mass(g), C.initial)
})

test('FLUX · absorbent beams drain liquid, rollers destroy rigid metal', () => {
  const heat = () => chamber([beam(0, 120, 360, 120, 'heat')])
  assert.equal(mass(run(heat(), 2, true)), C.initial)
  assert.equal(run(heat(), 6, false).dead, 'Mass depleted')
  const mill = () => chamber([beam(0, 120, 360, 120, 'mill')])
  assert.equal(run(mill(), 1, true).dead, 'Caught in the rollers')
  assert.ok(run(mill(), 1, false).y > 140)
})

test('FLUX · the first course teaches bounce, flow and shatter with just two holds', () => {
  const g = run(create(18), 6, (g) => g.time < 2 || g.time >= 4.2)
  assert.ok(g.bounces >= 1 && g.shattered === 1 && depth(g) > 90 && g.losses === 0)
  assert.equal(run(create(18), 15, true).cleared, 1)
  assert.equal(run(create(1), 65, false).dead, 'Mass depleted')
})

test('FLUX · rapid toggling at contacts remains bounded', () => {
  for (const n of [1, 3, 9, 16]) {
    const g = create(n)
    run(g, 24, (g, i) => {
      assert.ok(Number.isFinite(g.x + g.y + g.vx + g.vy))
      assert.ok(Math.abs(g.vx) <= C.horizontalLimit + 0.1)
      assert.ok(Math.abs(g.vy) < C.maxSpeed + 100)
      assert.ok(mass(g) + g.loose.length <= C.maximum)
      return Math.floor(i / n) % 2 === 0
    })
  }
})

// A repeatable route through the procedural course. The controller only
// decides whether to hold, with no modification of position or physics.
function route(g) {
  const s = g.sections.find((s) => !s.scored)
  if (g.time > 0 && g.time % 1 < C.step) {
    assert.ok(g.sections.length < 10 && g.recent.length <= 3 && g.loose.length < C.maximum)
  }
  const y = g.y - s.y
  switch (s.name) {
    case 'throat':
    case 'press':
    case 'fork':
    case 'breath':
    case 'bypass':
      return false
    case 'cascade':
      return y > 177
    case 'switch':
      return y > 118
    case 'mill':
      return y > 91
    default:
      return true
  }
}
test('FLUX · long seeded runs recycle sections, reach deep combinations and replay exactly', () => {
  function replay(seed) {
    const g = run(create(seed), 125, route)
    assert.ok(g.cleared >= 45 && !g.dead)
    return [g.score, g.x, g.y, g.random(), g.shattered, g.losses]
  }
  assert.deepEqual(replay(1), replay(1))
  assert.notDeepEqual(replay(2), replay(54))
})
