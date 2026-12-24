import test from 'node:test'
import assert from 'node:assert/strict'
import { arena, inside, move, player, steer, tune as C, dt } from '../games/afterimage/motion.js'
import { impact, recording, sweep } from '../games/afterimage/recording.js'
import { delayFor, start, step } from '../games/afterimage/run.js'
import { lab, populate } from '../games/afterimage/lab.js'
import { route } from './afterimage-route.js'

function near(a, b) {
  assert.ok(Math.abs(a - b) < 1e-8, a + ' differs from ' + b)
}
function advance(g, n) {
  for (let i = 0; i < n; i++) step(g)
}

test('Single-input steering changes curvature smoothly and preserves speed', () => {
  const board = arena()
  const p = player(board, {})
  for (let i = 0; i < 360; i++) {
    steer(p, i % 120 < 60)
    const { x, y, w } = p
    const hit = move(p, board)
    const length = hit
      ? Math.hypot(hit.x - x, hit.y - y) + Math.hypot(p.x - hit.x, p.y - hit.y)
      : Math.hypot(p.x - x, p.y - y)
    near(length, C.speed * dt)
    assert.ok(Math.abs(w - p.w) <= C.acceleration * dt + 1e-9)
    if (i % 60 === 11) near(p.w, p.held ? p.turn : -p.turn)
  }
  const b = player(board, { mode: 'B' })
  steer(b, true)
  move(b, board)
  assert.ok(b.w > 0)
  steer(b, false)
  move(b, board)
  near(b.w, 0)
  steer(b, true)
  move(b, board)
  assert.ok(b.w < 0)
  const c = player(board, { mode: 'C' })
  steer(c, true, { x: 12, y: 10 })
  move(c, board)
  assert.ok(c.w < 0)
})

test('Wall contact is interpolated on both sides of the bounce in every arena', () => {
  for (const shape of ['rounded', 'box', 'circle']) {
    const g = start({ mode: 'B', shape, empty: true })
    for (let n = 0; n < 12000; n++) {
      if (n % 237 === 0) steer(g.p, !g.p.held)
      step(g)
      assert.ok(inside(g.board, g.p.x, g.p.y, C.player - 0.0001))
    }
    assert.ok(g.tape.bounces.size > 3)
    for (const [i, b] of g.tape.bounces) {
      const point = g.tape.read(i - 1 + b.k)
      near(point.x, b.x)
      near(point.y, b.y)
      const before = g.tape.read(i - 1 + b.k * 0.5),
        after = g.tape.read(i - 0.5 * (1 - b.k))
      near(before.a, (g.tape.read(i - 1).a + b.before) / 2)
      near(after.a, (g.tape.read(i).a + b.after) / 2)
      near(
        Math.hypot(before.x - b.x, before.y - b.y) + Math.hypot(after.x - b.x, after.y - b.y),
        C.speed * dt * 0.5,
      )
    }
  }
})

test('Every delayed head follows the original continuing path across recording pages', () => {
  const g = start({ invulnerable: true })
  const samples = []
  for (let n = 0; n <= 120 * C.hz; n++) {
    if (n) step(g)
    const { x, y, a, w, speed } = g.p
    samples.push({ x, y, a, w, speed })
    if (n % 107 === 0) steer(g.p, !g.p.held)
    if (n % (5 * C.hz) === 0) assert.equal(g.copies.length, n / (5 * C.hz))
    for (const echo of g.copies) {
      const k = n - echo.delay
      if (!k || k % 73 === 0) assert.deepEqual(g.tape.read(k), samples[k])
    }
  }
  assert.equal(g.tape.last, 120 * C.hz)
  assert.equal(g.copies[0].delay, 5 * C.hz)
  assert.notDeepEqual(g.tape.read(g.tick - g.copies[0].delay), samples[0])
  for (let n = 1023; n < g.tick; n += 1024) {
    if (!g.tape.bounces.has(n + 1))
      near(g.tape.read(n + 0.5).x, (samples[n].x + samples[n + 1].x) / 2)
  }
  assert.ok(!g.dead)
})

test('Fixed copy offsets have bounded variation and can be compared with exact five second intervals', () => {
  assert.equal(delayFor(1), 600)
  for (let i = 2; i < 1000; i++) {
    const gap = (delayFor(i) - delayFor(i - 1)) / C.hz
    assert.ok(gap >= 4 && gap <= 6)
    near(delayFor(i, 5, 0), 600 * i)
  }
})

test('Relative swept contacts include fast crossings, grazing passes and reflected substeps', () => {
  near(sweep(-10, 0, 10, 0, 2), 0.4)
  near(sweep(-10, 2, 10, 2, 2), 0.5)
  assert.equal(sweep(-10, 2.01, 10, 2.01, 2), Infinity)
  assert.equal(sweep(3, 0, 4, 0, 2), Infinity)
  near(sweep(0, 0, 1, 0, 2), 0)
  const tape = recording(100)
  for (const x of [4, 4, -5, -5]) tape.write({ x, y: 0, a: 0, w: 0 })
  tape.write({ x: -5, y: 0, a: 0, w: 0 }, { k: 0.5, x: 5, y: 0, before: 0, after: Math.PI })
  near(impact(tape, 4, 3, 1, { p: {}, q: {} }), 0.4)
  assert.ok(C.hit < C.copy && C.hit < C.player)
})

test('Overlapping spawns get grace, then a repeated circle becomes lethal', () => {
  for (const held of [false, true]) {
    const g = start()
    steer(g.p, held)
    advance(g, delayFor(2))
    const echo = g.copies[1]
    assert.ok(!g.dead)
    const live = echo.live
    advance(g, live - g.tick)
    assert.ok(echo.live > live)
    advance(g, echo.live - g.tick)
    assert.ok(!g.dead)
    step(g)
    assert.equal(g.dead, echo)
    near(g.frame, echo.live)
  }
})

test('Figure eights, fixed taps and asymmetric turns all eventually collide', () => {
  for (const [a, b] of [
    [144, 144],
    [50, 50],
    [6, 6],
    [66, 174],
    [60, 30],
  ]) {
    const g = start()
    for (let i = 0; i < 240 * C.hz && !g.dead; i++) {
      steer(g.p, i % (a + b) < a)
      step(g)
    }
    assert.ok(g.dead)
  }
})

test('Only the current player can collect a star, and stars leave survival time unchanged', () => {
  const g = start({ invulnerable: true })
  advance(g, 600)
  g.pickup = g.tape.read(1)
  step(g)
  assert.equal(g.bonus, 0)
  g.pickup = { x: g.p.x, y: g.p.y }
  step(g)
  assert.equal(g.bonus, 1)
  assert.equal(g.frame, 602)
  assert.equal(g.pickup, null)
  advance(g, Math.ceil(C.respawn * C.hz) + 1)
  assert.ok(inside(g.board, g.pickup.x, g.pickup.y, 19))
})

test('Recorded mobile run contacts the same head at the exact collision radius', () => {
  for (const pickups of [true, false]) {
    const g = start({ pickups })
    for (const [i, ticks] of route.entries()) {
      steer(g.p, i % 2 === 0)
      advance(g, ticks)
    }
    assert.equal((g.frame / C.hz).toFixed(2), '28.13')
    assert.equal(g.dead.index, 3)
    assert.equal(g.copies.length, 5)
    assert.equal(g.bonus, pickups ? 3 : 0)
    const p = g.tape.read(g.frame),
      q = g.tape.read(g.frame - g.dead.delay)
    near(Math.hypot(p.x - q.x, p.y - q.y), 2 * C.hit)
  }
})

test('Stress mode builds a long shared history and remains behind the lab switch', () => {
  const params = new URLSearchParams('stress=48&mode=B')
  assert.deepEqual(lab(params), {})
  params.set('lab', '')
  const g = start(lab(params))
  populate(g)
  assert.equal(g.copies.length, 48)
  assert.equal(g.tape.last, g.tick)
  assert.equal(g.p.mode, 'B')
  assert.equal(g.dead, null)
})
