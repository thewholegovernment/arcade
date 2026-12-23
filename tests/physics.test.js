import { test } from 'node:test'
import assert from 'node:assert/strict'
import { world, step, P } from '../site/zeno/physics.js'
import { levels } from '../site/zeno/levels.js'
import { solutions } from './solutions.js'

function play(level, presses) {
  const g = world(level)
  for (let i = 0; i < 8 / P.dt && g.state === 'running'; i++) {
    const action = presses.find(([a, z]) => i >= Math.round(a / P.dt) && i < Math.round(z / P.dt))
    step(g, action && { x: action[2], y: action[3] })
  }
  return g.state
}

levels.forEach((level, i) => {
  test(level.name, () => {
    assert.notEqual(play(level, []), 'won', 'hands-free bypass')
    assert.equal(play(level, solutions[i]), 'won')
  })
})

test('freezing preserves momentum and local phase', () => {
  for (const i of [0, 2, 3, 5, 7]) {
    const g = world(levels[i]),
      m = g.parts.find((p) => p.moving)
    for (let j = 0; j < 30; j++) step(g)
    const before = { ...m, held: true }
    for (let j = 0; j < 80; j++) step(g, { x: m.x, y: m.y })
    assert.deepEqual(m, before)
    step(g, null)
    assert.equal(m.t, before.t + P.dt)
  }
  const g = world(levels[0])
  for (let i = 0; i < 90; i++) step(g)
  const saved = { ...g.ball, held: true }
  for (let i = 0; i < 180; i++) step(g, saved)
  assert.deepEqual(g.ball, saved)
  step(g)
  assert.ok(g.ball.vx > 0 && g.ball.vy > 0)
})

test('a shot bounces off the stopped particle without displacing it', () => {
  const g = world({
    start: [180, 160],
    goal: [100, 300],
    parts: [
      {
        x: 180,
        y: 160,
        h: 0,
        a: 0,
        r: 11,
        hot: true,
        moving: true,
        shot: true,
        slide: [110, 0, 1, 0],
      },
    ],
  })
  const shot = g.parts[0]
  let closest = Infinity
  for (let i = 0; i < 240; i++) {
    step(g, { x: 137, y: 160 })
    closest = Math.min(closest, shot.x - 180)
    assert.equal(g.ball.x, 180)
    assert.equal(g.ball.y, 160)
  }
  assert.ok(closest >= 18 && closest < 19)
  assert.ok(shot.vx > 0)
})

test('a descending block stops against a frozen platform and continues on release', () => {
  const g = world({
    start: [55, 110],
    goal: [55, 600],
    parts: [
      { x: 230, y: 100, a: 0, h: 45, r: 9, moving: true, fall: 180 },
      { x: 230, y: 250, a: 0, h: 58, r: 7, moving: true, slide: [0, 25, 1, 0] },
    ],
  })
  const [block, platform] = g.parts
  // Touch below the platform so the falling block stays outside the field.
  for (let i = 0; i < 200; i++) step(g, { x: 230, y: 320 })
  assert.ok(!block.held && platform.held)
  assert.ok(block.y <= 259 && block.y > 256)
  const t = block.t
  step(g)
  assert.ok(block.t > t)
})

test('later puzzles survive small variations in gesture timing', () => {
  for (const [i, level] of levels.entries()) {
    if (i < 8) continue
    const attempts = [-0.08, -0.05, -0.03, 0, 0.03, 0.05, 0.08].map((delta) =>
      play(
        level,
        solutions[i].map(([a, b, x, y]) => [a ? a + delta : 0, b + delta, x, y]),
      ),
    )
    assert.ok(attempts.filter((s) => s === 'won').length >= 4, level.name)
  }
})
