import { test } from 'node:test'
import assert from 'node:assert/strict'
import { levels } from '../games/fault-line/levels/index.js'
import { experiment } from '../games/fault-line/experiment.js'
import { progress } from '../games/fault-line/objective.js'
import { viewpoint, framing } from '../games/fault-line/camera.js'
import { frontZ } from '../games/fault-line/trestle.js'
import { complete, record } from '../games/fault-line/progress.js'

const plans = [
  [[14, 15, 52, 53, 150, 155], 1210, [23, 24], [9, 10, 42, 43, 61, 62]],
  [[0, 6], 640, [9, 12], [9, 11]],
  [[7, 10], 410, [10, 26], [28, 31]],
  [[0, 1, 13, 43], 1380, [13], [13, 43, 61, 62]],
  [[0, 3, 5], 330, [0, 1], [1, 3, 5, 7, 10]],
  [[3, 6, 11], 600, [6], [3, 6, 11, 16]],
  [
    [0, 1, 3, 5, 7, 11, 15, 20, 21, 23, 25, 27, 31, 35],
    1960,
    [50, 51, 53, 55, 57],
    [0, 1, 3, 5, 7, 20, 21, 23, 25, 27, 50, 51, 53, 55, 57],
  ],
]
function advance(g, n) {
  for (let i = 0; i < n; i++) g.advance()
}
for (const [i, level] of levels.entries()) {
  test(level.name + ' · intact for thirty seconds, supported, finite diagnostics', () => {
    const g = experiment(level),
      s = g.state,
      w = s.world
    for (const n of level.nodes.filter((n) => n.fixed))
      assert.ok(
        level.foundations.some(
          (f) =>
            Math.abs(f.x - n.x) <= f.width / 2 + 1e-6 && Math.abs(f.y - n.y) <= f.height / 2 + 1e-6,
        ),
      )
    g.reset('sim')
    advance(g, 3600)
    assert.equal(s.world.failures, 0)
    assert.ok(!s.success)
    if (level.conditions) assert.equal(s.result, 'lost')
    else assert.ok(s.progress < 1)
    for (const b of s.world.bodies) {
      const initial = w.bodies[b.id]
      // Unattached loads can creep a few centimetres over thirty seconds.
      const tolerance = b.prop && !b.protected ? 0.03 : 0.01
      assert.ok(Math.hypot(initial.x - b.x, initial.y - b.y) < tolerance, b.id + ' drift')
      assert.equal(b.util, Math.max(b.connection, b.memberUtil))
      assert.ok(
        b.util < 1 &&
          b.shearUtil >= 0 &&
          b.ends.every(
            (e, j) =>
              e.damage === initial.ends[j].damage &&
              (level.conditions ? e.damage < 0.004 : e.damage === 0),
          ),
      )
      g.inspect(b.id)
      assert.ok(s.inspect.governing && Number.isFinite(s.inspect.connection))
    }
  })
  test(level.name + ' · partial damage, two solutions, deterministic reset', () => {
    const [cuts, cost, partial, alternate] = plans[i]
    const g = experiment(level),
      s = g.state,
      baseline = s.world
    function run(ids) {
      g.reset('plan')
      assert.equal(s.world, baseline)
      assert.equal(s.world.failures, 0)
      g.edits('clear')
      ids.forEach((id) => g.edits('mark', id))
      g.reset('sim')
      advance(g, level.conditions ? 1500 : 840)
      return s.world.bodies.map((b) => [b.x, b.y, b.a, b.broken])
    }
    run(partial)
    assert.ok(!s.success && s.progress > 1 && s.world.failures > 0)
    run(alternate)
    assert.ok(s.success)
    const result = run(cuts)
    assert.equal(s.cost, cost)
    assert.ok(s.success && s.cost <= level.budget)
    g.reset('sim')
    advance(g, level.conditions ? 1500 : 840)
    assert.deepEqual(
      s.world.bodies.map((b) => [b.x, b.y, b.a, b.broken]),
      result,
    )
    assert.equal(s.best, cost)
    assert.equal(baseline.tick, 0)
  })
  test(level.name + ' · framing and picking on phone and desktop', () => {
    for (const [clientWidth, viewportHeight] of [
      [360, 600],
      [360, 720],
      [390, 700],
      [412, 800],
      [568, 320],
      [667, 375],
      [844, 390],
      [1366, 768],
      [390, 844],
    ]) {
      // Match the canvas between the bars. Its origin excludes the toolbar already.
      const clientHeight = viewportHeight - (viewportHeight < 600 ? 44 : 90)
      const frame = framing(level)
      const view = viewpoint({ clientWidth, clientHeight }, frame)
      const scale = view.update(1)
      for (const n of level.nodes) {
        assert.ok(Math.abs(n.x) * scale < clientWidth / 2 - 7)
        assert.ok(
          (Math.abs(n.y - frame.y) * Math.cos(0.21) + 1.8 * Math.sin(0.21)) * scale <
            clientHeight / 2 - 8,
        )
      }
      for (const b of level.members.filter((m) => !m.locked)) {
        const reachable = [0, 0.2, -0.2, 0.33, -0.33, 0.42, -0.42].some((k) => {
          const x = clientWidth / 2 + scale * (b.x + k * b.length * Math.cos(b.a))
          const y =
            clientHeight / 2 -
            scale *
              ((b.y + k * b.length * Math.sin(b.a) - frame.y) * Math.cos(0.21) -
                frontZ(b) * Math.sin(0.21))
          return view.pick(level.members, x, y, true) === b.id
        })
        assert.ok(reachable, clientWidth + ' member ' + b.id)
      }
    }
  })
}
test('Tank centre, road clips, group displacement and preservation', () => {
  const tower = experiment(levels[1]),
    id = levels[1].objective.target
  tower.edits('mark', id)
  assert.equal(tower.state.count, 0)
  tower.reset('sim')
  const tank = tower.state.world.bodies[id]
  assert.ok(tank.mass > 42 && tank.width === 6)
  tank.a = 1
  tank.y = 4.51
  assert.ok(progress(tower.state.world) < 100)
  tank.y = 4.5
  assert.equal(progress(tower.state.world), 100)
  const w = experiment(levels[2]).state.world
  for (const b of w.bodies) if (b.roof) b.removed = true
  assert.equal(progress(w), 0)
  const road = w.bodies.find((b) => b.group === 'road')
  road.a = Math.PI / 2
  road.y = 4
  assert.equal(progress(w), 6.25)
  w.level = { ...w.level, objective: { group: 'road', displacement: 3 } }
  assert.equal(progress(w), 12.5)
  w.level.objective.preserve = { group: 'road', limit: 2 }
  assert.equal(progress(w), 0)
})
test('Stable site identifiers, best cost and cut count are independent', () => {
  const store = new Map([['faultBest', '1210']])
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) },
  })
  try {
    assert.equal(new Set(levels.map((l) => l.id)).size, levels.length)
    const [pine, tower, cedar] = levels
    assert.equal(record(pine).cost, 1210)
    complete(tower, { cost: 720, count: 2, selected: [2, 3] })
    assert.ok(!record(tower).onBudget)
    complete(tower, { cost: 690, count: 3, selected: [1, 2, 3] })
    assert.deepEqual(record(tower), {
      completed: true,
      onBudget: true,
      stars: 2,
      cost: 690,
      count: 2,
      plan: [1, 2, 3],
    })
    assert.deepEqual(record(cedar), { stars: 0 })
    assert.equal(record(pine).cost, 1210)
  } finally {
    delete globalThis.localStorage
  }
})

test('Zoomed cutaway picks the visible beam, without a second hidden face', () => {
  const level = levels[4],
    view = viewpoint({ clientWidth: 1366, clientHeight: 768 }, level.camera)
  view.magnify(6)
  const scale = view.update(1)
  const beam = level.members.find((b) => b.room)
  const b = { ...beam, x: 0, y: level.camera.y }
  const offset = scale * frontZ(b) * Math.sin(0.21)
  assert.equal(view.pick([b], 683, 384 + offset, true), b.id)
  assert.equal(view.pick([b], 683, 384 - offset, true), -1)
})
