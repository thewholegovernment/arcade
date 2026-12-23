import test from 'node:test'
import assert from 'node:assert/strict'
import { orbit, move, tune as C, omega, TAU, clamp } from '../games/spiral/physics.js'
import { sequence } from '../games/spiral/patterns.js'
import { start, step, contact } from '../games/spiral/run.js'
import { route } from './spiral-route.js'

function wait(g, n, held) {
  for (let i = 0; i < n; i++) step(g, held)
}

test('SPIRAL · inward acceleration, quick reversals and gentle limits at both radii', () => {
  const p = orbit()
  const initial = p.w
  move(p, true)
  assert.ok(p.v < 0 && p.w > initial)
  for (let i = 0; i < 33; i++) move(p, true)
  const before = p.r
  let farthest = 0
  for (let i = 0; i < 150; i++) {
    move(p, false)
    farthest = Math.max(farthest, before - p.r)
  }
  assert.ok(farthest > 0 && farthest < 4)
  assert.equal(p.r, C.outer)
  assert.equal(p.v, 0)
  const v = []
  while (p.r > C.inner && v.length < 150) {
    move(p, true)
    v.push(p.v)
  }
  assert.equal(p.r, C.inner)
  assert.ok(v.length * C.dt >= 0.8 && v.length * C.dt <= 1.2)
  assert.ok(Math.abs(v.at(-3)) < C.inSpeed * 0.3)
  assert.equal(p.v, 0)
  move(p, false)
  assert.ok(p.v > 0)
})

test('SPIRAL · 100 ms alternating pulses hold a narrow lane without drift', () => {
  const p = orbit()
  let lo = Infinity,
    hi = -Infinity
  for (let i = 0; i < 12000; i++) {
    move(p, i % 24 < 12)
    if (i > 120) {
      lo = Math.min(lo, p.r)
      hi = Math.max(hi, p.r)
    }
  }
  assert.ok(lo > 104 && hi < 112 && hi - lo < 5)
})

test('SPIRAL · sandbox angular profiles separate arrival times and keep stable speeds', () => {
  const middle = (C.inner + C.outer) / 2
  assert.ok(Math.abs(TAU / omega(C.inner) - 1.76) < 0.01)
  assert.ok(Math.abs(TAU / omega(middle) - 3.27) < 0.01)
  assert.ok(Math.abs(TAU / omega(C.outer) - 4.96) < 0.01)
  const speeds = ['linear', 'soft', 'inverse', 'square'].map((x) => omega(middle, x))
  assert.deepEqual(
    speeds,
    [...new Set(speeds)].sort((a, b) => b - a),
  )
  const a = start(1, { sandbox: true }),
    b = start(1, { sandbox: true, curve: 'uniform' })
  wait(a, 600, true)
  wait(b, 600, true)
  assert.ok(a.p.arc > b.p.arc + TAU)
  assert.equal(a.p.r, b.p.r)
  assert.equal(a.score, 0)
  assert.equal(a.items.length, 0)
})

test('SPIRAL · capsule tips and curved edges stay solid across zero angle, glow is harmless', () => {
  const o = {
    walls: [
      {
        pts: [
          { x: 62, y: 0 },
          { x: 105, y: 0 },
        ],
        width: C.wall,
      },
    ],
  }
  const edge = 105 + C.hit + C.wall
  assert.ok(C.hit < C.particle)
  for (const a of [0, -TAU, TAU * 20]) {
    assert.ok(contact(o, a, edge - 0.01))
    assert.equal(contact(o, a, edge + 0.01), false)
    assert.equal(contact(o, a, 51), false)
    assert.ok(contact(o, a + 0.045, 78))
    assert.equal(contact(o, a - 0.2, 78), false)
  }
  // The relative displacement in one tick is smaller than the hit radius.
  for (let r = C.inner; r <= C.outer; r++) {
    const speed = Math.hypot(r * (omega(r) + 0.37), C.inSpeed + 35)
    assert.ok(speed * C.dt < C.hit)
  }
})
test('SPIRAL · both parked orbits and fixed tapping rhythms fail', () => {
  for (const [a, b] of [
    [1, 0],
    [0, 1],
    [18, 18],
    [30, 30],
    [60, 60],
    [110, 95],
    [90, 120],
  ]) {
    const g = start()
    for (let i = 0; i < 2400 && !g.dead; i++) step(g, i % (a + b) < a)
    assert.ok(g.dead && g.dead.live)
    assert.ok(g.time > 3 && g.time - g.dead.born > C.preview)
  }
})
test('SPIRAL · the phone replay collects 13 diamonds and clips a rotating arc', () => {
  const g = start()
  for (const [held, coast] of route) {
    wait(g, held, true)
    wait(g, coast, false)
  }
  assert.equal(g.ticks, 2943)
  assert.equal(g.laps, 7)
  assert.equal(g.hits, 13)
  assert.equal(g.score, 97)
  assert.equal(g.cleared, 14)
  assert.equal(g.dead.name, 'bow')
  const p = { ...g.p }
  wait(g, 180, true)
  assert.deepEqual(g.p, p)
})
test('SPIRAL · seeded phrases stay repeatable across restarts', () => {
  const a = sequence(42),
    b = sequence(42),
    c = sequence(65)
  const phrases = (fn) => Array.from({ length: 160 }, () => fn().name)
  const sample = phrases(a)
  assert.deepEqual(sample, phrases(b))
  assert.notDeepEqual(sample, phrases(c))
})
test('SPIRAL · a 125 ms steering policy can thread every pattern, even at maximum difficulty', () => {
  const kinds = new Set()
  for (const seed of [1, 5, 40, 87, 155, 888, 1422, 93331]) {
    const g = start(seed)
    let held = false,
      previous = -1
    while (!g.dead && g.cleared < 125 && g.time < 370) {
      // Aim at the next visible target with the current braking distance.
      // The controller only gets to change state eight times per second.
      if (g.ticks % 15 === 0) {
        const o = g.items.find((o) => o.d < o.sweep + 0.06)
        let goal = 78
        if (o) {
          const lead = 0.14
          const k = o.sweep ? clamp((o.d + lead * (g.p.w - o.spin)) / o.sweep) : 0
          goal = o.goal + (o.end - o.goal) * k
          if (o.kind === 'iris') goal += Math.sin((g.time - o.born + lead) * 1.82 + o.phase) * 8
        }
        held = g.p.r + 0.079 * g.p.v > goal
      }
      step(g, held)
      assert.ok(g.items.length <= 5)
      assert.ok(g.p.r >= C.inner && g.p.r <= C.outer)
      assert.ok(g.score >= previous)
      previous = g.score
      for (const o of g.items) {
        if (!o.live) assert.ok(o.d < -1.5)
        if (Math.abs(o.d - o.sweep * 0.5) < 0.016) {
          assert.equal(contact(o, o.sweep * 0.5, o.aim ?? (o.goal + o.end) / 2), false)
        }
        kinds.add(o.kind)
      }
    }
    assert.equal(g.cleared, 125, 'seed ' + seed + ', ' + g.dead?.name)
    assert.ok(g.hits > 100 && g.hits <= g.cleared + 1)
  }
  assert.deepEqual([...kinds].sort(), ['arc', 'bridge', 'channel', 'gate', 'iris', 'orb', 'tide'])
})
