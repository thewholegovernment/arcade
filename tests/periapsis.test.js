import test from 'node:test'
import assert from 'node:assert/strict'
import { config as C, flight, hold, fly, limit } from '../games/periapsis/flight.js'
import { cell, course } from '../games/periapsis/course.js'
import { start, step, touches } from '../games/periapsis/run.js'
import { route } from './periapsis-route.js'

function input(p, pressed, ticks) {
  hold(p, pressed)
  for (let i = 0; i < ticks; i++) fly(p)
}
function replay(g, pairs) {
  for (const [i, n] of pairs.flat().entries()) {
    hold(g.p, i % 2 === 0)
    for (let j = 0; j < n; j++) step(g)
  }
}
test('PERIAPSIS · a tap flips the cue with minimal drift, repeated events never change direction', () => {
  const p = flight()
  assert.equal(p.next, 1)
  input(p, true, 9)
  assert.equal(p.next, -1)
  assert.equal(hold(p, true), false)
  input(p, false, 15)
  assert.equal(hold(p, false), false)
  assert.equal(p.omega, 0)
  assert.ok(p.angle > 0 && p.angle < 0.04)
  const exit = p.angle
  input(p, false, 240)
  assert.equal(p.angle, exit)
  input(p, true, 60)
  assert.ok(p.angle < -0.55)
  assert.equal(p.next, 1)
})
test('PERIAPSIS · the same S stroke distinguishes all three models', () => {
  const [a, b, c] = ['A', 'B', 'C'].map((mode) => {
    const p = flight(mode)
    for (const pressed of [true, false, true, false]) input(p, pressed, 60)
    return p
  })
  assert.ok(Math.abs(a.angle) < 1e-6 && a.x > 60 && a.y > 180)
  assert.ok(b.omega < 0 && b.angle > 0.05)
  assert.ok(c.angle > 1.3 && c.x > a.x)
  const before = b.omega
  input(b, true, 1)
  assert.ok(b.omega < 0 && b.omega > before)
  input(b, true, 14)
  assert.ok(b.omega > 0)
})
test('PERIAPSIS · 20 minutes of loops, reversals and taps preserve speed and radius', () => {
  const p = flight()
  input(p, true, 140)
  assert.equal(p.omega, limit)
  const r = C.speed / limit,
    cx = p.x + r * Math.cos(p.angle),
    cy = p.y - r * Math.sin(p.angle)
  assert.ok(r >= C.minRadius)
  for (let i = 0; i < 1200 / C.dt; i++) {
    if (i > 5000 && (i < 7000 || i % 89 === 0 || i % 101 === 0)) hold(p, !p.held)
    const { x, y } = p
    fly(p)
    const length = Math.hypot(x - p.x, y - p.y)
    assert.ok(length <= C.speed * C.dt + 1e-9 && length > C.speed * C.dt * 0.9999)
    assert.ok(Math.abs(p.omega) <= limit)
    if (i <= 5000) assert.ok(Math.abs(Math.hypot(p.x - cx, p.y - cy) - r) < 1e-7)
  }
})
test('PERIAPSIS · matching half turns can recover from flying down without losing the peak', () => {
  const g = start(1, 'A', true)
  replay(g, [[140, 320]])
  assert.ok(g.p.y < 0)
  const peak = g.distance
  replay(g, [[140, 440]])
  assert.ok(g.p.y > 0 && g.distance >= peak && Math.abs(g.p.angle) < 1e-6)
  assert.equal(g.bands.length, 0)
})
test('PERIAPSIS · a rotating arc has solid caps, an empty centre and an open gap', () => {
  const o = { type: 'arc', x: 0, y: 0, r: 6, radius: 110, half: Math.PI / 2, phase: 0, rate: 0.25 }
  assert.equal(touches(o, 0, 0, 0), false)
  assert.equal(touches(o, 110, 0, 0), true)
  assert.equal(touches(o, -10, 110, 0), true)
  assert.equal(touches(o, -12, 110, 0), false)
  assert.equal(touches(o, -110, 0, 0), false)
  assert.equal(touches(o, -110, 0, 4 * Math.PI), true)
})
test('PERIAPSIS · a held input follows both mirrored versions of the precision channel', () => {
  const sides = new Set()
  for (let seed = 0; seed < 8; seed++) {
    const b = cell(seed, 7, 0)
    const [first] = b.objects.filter((o) => o.type === 'mote')
    const sign = Math.sign(first.x - b.cx)
    sides.add(sign)
    const p = flight()
    Object.assign(p, { x: first.x, y: first.y, angle: -sign * 0.83, next: sign })
    for (let i = 0; i <= 90; i++) {
      for (const o of b.objects)
        if (o.type !== 'mote') assert.equal(touches(o, p.x, p.y, i * C.dt), false)
      input(p, true, 1)
    }
  }
  assert.equal(sides.size, 2)
})
test('PERIAPSIS · procedural space stays bounded, repeatable and open between columns', () => {
  const around = course(50)
  const before = around(0, 3800)
  for (let i = 0; i < 500; i++) {
    const b = cell(50, i, 0)
    const bands = around(b.cx, b.cy)
    assert.ok(bands.length <= 42)
    for (const o of b.objects) {
      if (o.type === 'mote') continue
      let reach = Math.abs(o.x - b.cx) + (o.travel || o.radius || 0)
      if (o.type === 'rail') reach = Math.max(...o.pts.map((p) => Math.abs(p.x - b.cx)))
      // The concentric passage uses only the inside-facing sectors.
      if (b.type === 'channel')
        reach = Math.max(
          ...[-1, 0, 1].map((k) =>
            Math.abs(o.x - b.cx + o.radius * Math.cos(o.phase + k * o.half)),
          ),
        )
      assert.ok(C.world.width / 2 - reach - o.r - C.radius > C.minRadius)
    }
  }
  assert.deepEqual(around(0, 3800), before)
  assert.notDeepEqual(course(51)(0, 3800), before)
})
test('PERIAPSIS · a mote pays once across loops, parallel lanes and regenerated bands', () => {
  const g = start()
  function visit(column) {
    const mote = cell(1, 0, column).objects.find((o) => o.type === 'mote')
    Object.assign(g.p, { x: mote.x, y: mote.y })
    step(g)
  }
  visit(0)
  const score = g.score
  visit(0)
  visit(9)
  visit(0)
  assert.equal(g.bonus, 2)
  assert.equal(g.score, score)
  for (let row = 1; row < 70; row++) {
    const mote = cell(1, row, 0).objects.find((o) => o.type === 'mote')
    Object.assign(g.p, { x: mote.x, y: mote.y })
    step(g)
    assert.equal(g.dead, null)
    assert.ok(g.seen.size <= 4)
  }
  const high = g.score
  visit(0)
  assert.equal(g.score, high)
})
test('PERIAPSIS · flexible opening, deterministic touch run and final contact at 614 m', () => {
  const straight = start()
  replay(straight, [[0, 700]])
  assert.equal(straight.distance, 76)
  for (const n of [44, 48, 52, 58, 60, 63, 68, 72]) {
    const g = start()
    replay(g, [
      [n, 90],
      [n, 1400],
    ])
    assert.ok(g.distance >= 180)
  }
  const g = start()
  replay(g, route)
  assert.equal(g.dead, 'core')
  assert.equal(g.ticks, 4385)
  assert.equal(g.distance, 614)
  assert.equal(g.bonus, 60)
  assert.equal(g.score, 674)
  const p = { ...g.p }
  step(g)
  assert.deepEqual(g.p, p)
})
