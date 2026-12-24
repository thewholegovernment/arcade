import { test } from 'node:test'
import assert from 'node:assert/strict'
import { levels } from '../games/fault-line/levels/index.js'
import { experiment } from '../games/fault-line/experiment.js'
import { assessment } from '../games/fault-line/objective.js'
import { starsFor, record, complete } from '../games/fault-line/progress.js'
import { tuning } from '../games/fault-line/materials.js'

const experts = [
  [[15, 16, 53, 54, 150]],
  [[0, 6]],
  [[1, 2]],
  [[13, 43, 11]],
  [[0, 3, 5]],
  [[6, 11, 16]],
  [
    [50, 51, 53, 55, 57],
    [0, 1, 3, 5, 7],
  ],
]
function attempt(game, stages, delay = 1) {
  game.reset('plan')
  game.edits('clear')
  if (game.state.world.level.sequential) game.edits('delay', [0, delay])
  stages.forEach((ids, i) => {
    game.edits('stage', i)
    for (const id of ids) game.edits('mark', id)
  })
  game.reset('sim')
}
function finish(game) {
  const s = game.state
  while (!s.result && s.time < 22) game.advance()
  assert.ok(s.result)
  return s
}
for (const [i, level] of levels.entries()) {
  test(level.name + ' · verified expert plan', () => {
    const game = experiment(level)
    attempt(game, experts[i], 0.5)
    const s = finish(game)
    assert.equal(s.result, 'won', s.feedback)
    assert.equal(s.stars, 3)
    assert.equal(s.cost, level.expert)
    assert.ok(level.expert < level.budget)
    assert.equal(starsFor(level, level.budget), 2)
    assert.equal(starsFor(level, level.budget + 5), 1)
    assert.ok(s.checks.every((c) => c.ok))
    if (level.conditions) {
      const w = s.world
      const t = w.tick
      // Continue watching well past adjudication and check for late failures.
      for (let n = 0; n < 480; n++) game.advance()
      assert.equal(w.tick, t + 480)
      assert.ok(w.bodies.filter((b) => b.protected).every((b) => !b.broken && !b.damaged))
    }
  })
}
test('Willowbrook · a fourth cut destroys more of the house but ruins the glasshouse', () => {
  const g = experiment(levels[4])
  g.edits('mark', 41)
  assert.equal(g.state.count, 0)
  attempt(g, [[0, 3, 5, 7]])
  const s = finish(g)
  assert.ok(s.checks[0].ok && s.progress > 95)
  assert.equal(s.result, 'lost')
  assert.match(s.feedback, /Conservatory/)
  assert.equal(s.stars, 0)
  assert.equal(s.best, null)
  assert.ok(s.world.bodies.some((b) => b.prop && Math.hypot(b.x - b.x0, b.y - b.y0) > 2))
  g.reset('plan')
  assert.ok(!g.state.world.bodies.some((b) => b.damaged))
})
test('Ironworks · the same four columns cost a press or save it depending on timing', () => {
  const g = experiment(levels[5])
  attempt(g, [[1, 6, 11, 16]])
  const s = finish(g)
  assert.ok(s.checks[0].ok && !s.success)
  assert.match(s.feedback, /Press damaged by impact/)
  assert.ok(s.world.bodies.some((b) => b.group === 'press' && b.impact >= 6))
  attempt(g, [[1, 6], [11], [16]])
  const b = s.world.bodies[16]
  for (let i = 0; i < 239; i++) g.advance()
  assert.ok(!s.result && !b.removed && s.world.bodies[11].removed)
  const pose = [b.x, b.y, b.a]
  assert.notEqual(b.y, b.y0)
  g.advance()
  assert.ok(b.removed)
  assert.ok(Math.abs(b.y - pose[1]) <= tuning.dt * tuning.maxSpeed)
  assert.ok(!s.result)
  finish(g)
  assert.equal(s.stars, 2)
  const signature = () => [
    s.world.tick,
    s.feedback,
    ...s.world.bodies.map((b) => [b.x, b.y, b.a, b.removed, b.impact]),
  ]
  const first = signature()
  g.reset('sim')
  finish(g)
  assert.deepEqual(signature(), first)
})
test('Meridian · flattening the entire block can violate the lot and damage a neighbour', () => {
  const g = experiment(levels[6])
  attempt(g, [[0, 1, 5, 7]])
  const s = finish(g)
  assert.ok(s.checks[0].ok && !s.checks[1].ok)
  assert.ok(s.checks.slice(2).some((c) => !c.ok))
  assert.equal(s.result, 'lost')
  assert.match(s.feedback, /boundary/)
})
test('Stages · assignment, restricted access, timing, undo, redo and simultaneous legacy cuts', () => {
  const g = experiment(levels[5]),
    s = g.state
  g.edits('mark', 19)
  assert.equal(s.count, 0)
  g.edits('mark', 1)
  g.edits('stage', 2)
  g.edits('mark', 1)
  assert.equal(s.count, 1)
  assert.equal(s.stages.get(1), 2)
  g.edits('delay', [1, 1.75])
  assert.deepEqual(s.stageTimes, [0, 1, 2.75])
  g.edits('undo')
  g.edits('undo')
  assert.equal(s.stages.get(1), 0)
  g.edits('redo')
  g.edits('redo')
  g.edits('clear')
  g.edits('undo')
  assert.equal(s.stages.get(1), 2)
  assert.equal(s.stageTimes[2], 2.75)
  const pine = experiment(levels[0])
  pine.edits('stage', 2)
  pine.edits('mark', 2)
  pine.reset('sim')
  assert.ok(pine.state.world.bodies[2].removed)
  assert.equal(s.mode, 'plan')
  assert.equal(s.world.tick, 0)
})
test('Zone tests update after motion, ignore light chips and remember boundary excursions', () => {
  const zone = { left: -2, right: 2, bottom: 0, top: 4 }
  const conditions = [
    { type: 'delivery', group: 'cargo', ...zone },
    { type: 'clearance', group: 'bay', minMass: 0.25, ...zone },
    { type: 'contain', group: 'cargo', ...zone },
  ]
  const cargo = {
    id: 0,
    ends: [],
    vx: 0,
    vy: 0,
    w: 0,
    group: 'cargo',
    mass: 1,
    x: 0,
    y: 2,
    length: 3,
    width: 0.6,
    a: 0,
  }
  const beam = { ...cargo, group: 'bay', x: 3 }
  const w = {
    level: { conditions },
    bodies: [cargo, beam, { ...beam, x: 0, mass: 0.05 }],
    space: { hits: [] },
    failures: 0,
  }
  const check = assessment(w),
    s = { mode: 'sim' }
  check(s, 0)
  assert.deepEqual(
    s.checks.map((c) => c.ok),
    [true, false, true],
  )
  cargo.x = 1
  beam.a = Math.PI / 2
  check(s, 1)
  assert.deepEqual(
    s.checks.map((c) => c.ok),
    [false, true, false],
  )
  cargo.x = 0
  check(s, 2)
  assert.deepEqual(
    s.checks.map((c) => c.ok),
    [true, true, false],
  )
})
test('Preservation tolerates a brief vibration but rejects sustained rotation even without impact', () => {
  const b = { id: 0, x: 0, x0: 0, y: 0, y0: 0, a: 0, a0: 0, ends: [], mass: 3 }
  const w = {
    level: { conditions: [{ type: 'preserve', id: 0, name: 'Lathe', limit: 0.3, rotation: 0.2 }] },
    bodies: [b],
    space: { hits: [] },
  }
  const evaluate = assessment(w),
    state = { mode: 'sim' }
  b.x = 0.33
  for (let n = 0; n < 29; n++) evaluate(state, n)
  b.x = 0
  evaluate(state, 30)
  assert.equal(state.checks[0].ok, true)
  b.a = 0.26
  for (let n = 0; n < 30; n++) evaluate(state, 31 + n)
  assert.match(state.checks[0].reason, /tipped/)
})
test('Legacy progression acquires stars and a dearer replay never lowers the rating', () => {
  const saved = new Map([
    ['faultBest', '1210'],
    ['faultLine.v1.cedar-hollow-bridge', JSON.stringify({ cost: 410, completed: true, count: 2 })],
  ])
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, String(v)) },
  })
  try {
    assert.equal(record(levels[0]).stars, 2)
    assert.equal(record(levels[2]).stars, 2)
    const l = levels[6]
    const plan = {
      count: 10,
      selected: new Set([...experts[6].flat()]),
      cost: l.expert,
      stages: new Map([
        [50, 0],
        [0, 1],
      ]),
      delays: [0.5, 1],
    }
    complete(l, plan)
    complete(l, { ...plan, cost: 2200, count: 15 })
    assert.equal(record(l).stars, 3)
    assert.deepEqual(record(l).sequence.delays, [0.5, 1])
    assert.equal(record(levels[4]).stars, 0)
  } finally {
    delete globalThis.localStorage
  }
})

test('A late joint overload resets the quiet period and moving debris can time out', () => {
  const level = {
    conditions: [{ type: 'height', group: 'roof', elevation: 4, label: 'Clear roof' }],
  }
  const joint = { alive: true, n: { active: true }, util: 0 }
  const beam = {
    id: 0,
    group: 'roof',
    x: 0,
    y: 8,
    a: 0,
    length: 2,
    width: 0.5,
    vx: 0,
    vy: 0,
    w: 0,
    mass: 1,
    ends: [joint],
  }
  const w = { level, bodies: [beam], failures: 0, space: { hits: [] } }
  const check = assessment(w),
    s = { mode: 'sim' }
  beam.y = 2
  for (let tick = -30; tick < 419; tick++) check(s, tick)
  assert.ok(s.checks[0].ok && !s.result)
  joint.util = 1.2
  check(s, 419)
  joint.util = 0.3
  for (let tick = 420; tick < 539; tick++) check(s, tick)
  assert.ok(!s.result)
  check(s, 539)
  assert.equal(s.result, 'won')
  beam.y = 8
  const again = assessment(w),
    replay = { mode: 'sim' }
  beam.y = 2
  beam.vx = 1
  for (let tick = 0; tick <= 1440; tick++) again(replay, tick)
  assert.equal(replay.result, 'lost')
  assert.match(replay.feedback, /Unstable/)
})
