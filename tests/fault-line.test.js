import test from 'node:test'
import assert from 'node:assert/strict'
import { level } from '../games/fault-line/bridge.js'
import { build, settle, step, remove } from '../games/fault-line/physics.js'
import { experiment } from '../games/fault-line/experiment.js'
import { fallen, progress } from '../games/fault-line/objective.js'
import { tuning } from '../games/fault-line/materials.js'
import { viewpoint } from '../games/fault-line/camera.js'
import { frontZ } from '../games/fault-line/trestle.js'

const baseline = settle(build(level))
function attempt(cuts) {
  const w = structuredClone(baseline)
  remove(w, cuts)
  return w
}
function advance(w, seconds) {
  for (let i = 0; i < Math.round(seconds / tuning.dt); i++) step(w)
}
test('FAULT LINE · the intact span balances gravity on the visible masonry without drift', () => {
  const w = attempt([])
  assert.equal(w.failures, 0)
  assert.ok(w.bodies.every((b) => b.mass > 0 && b.inv > 0 && b.util < 1))
  const weight = w.bodies.reduce((sum, b) => sum + b.mass * tuning.gravity, 0)
  let reaction = 0
  for (const n of w.groups)
    if (n.fixed) {
      assert.ok(
        level.foundations.some(
          (f) => Math.abs(f.x - n.x) <= f.width * 0.5 && Math.abs(f.y - n.y) <= f.height * 0.5,
        ),
      )
      for (const e of n.ends) reaction += e.fy / tuning.dt
    }
  assert.ok(Math.abs(reaction / weight - 1) < 0.0001)
  advance(w, 20)
  assert.equal(w.failures, 0)
  for (const b of w.bodies) {
    const orig = baseline.bodies[b.id]
    assert.ok(Math.hypot(b.x - orig.x, b.y - orig.y) < 0.001)
  }
})
test('FAULT LINE · minor damage reroutes forces while an overloaded diagonal fails gradually', () => {
  for (const ids of [[25], [25, 26, 30, 31]]) {
    const w = attempt(ids)
    advance(w, 1.3)
    assert.equal(w.failures, 0)
    assert.equal(progress(w), 0)
    assert.ok(
      w.bodies.some((b) => !b.removed && Math.abs(b.util - baseline.bodies[b.id].util) > 0.05),
    )
  }
  const w = attempt([23])
  advance(w, 1)
  assert.equal(w.failures, 0)
  assert.ok(w.bodies[26].util > 1)
  advance(w, 4)
  assert.ok(w.bodies[26].broken)
  assert.ok(w.failures > 0 && w.failures < 5)
  assert.equal(progress(w), 0)
})
test('FAULT LINE · two missing supports cause localized collapse, assemblies, impacts and splashes', () => {
  const w = attempt([23, 24])
  advance(w, 1.55)
  assert.ok(
    w.bodies.some(
      (b) => b.kind === 'deck' && b.y < 23 && b.ends.every((e) => e.alive && e.n.active),
    ),
  )
  advance(w, 3)
  assert.ok(progress(w) > 24 && progress(w) < 36)
  for (const type of ['ground', 'hit', 'water'])
    assert.ok(
      w.events.some((e) => e.type === type),
      type,
    )
  assert.ok(w.bodies.filter((b) => b.broken).every((b) => !b.removed))
})
test('FAULT LINE · count dropped track length including intact, rotated and removed sections', () => {
  const b = { y0: 25, y: 19, length: 4, a: Math.PI / 2 }
  assert.equal(fallen(b, 6), 0.5)
  b.y = 18
  assert.equal(fallen(b, 6), 0.75)
  b.y = 11
  assert.equal(fallen(b, 6), 1)
  b.y = 25
  b.removed = true
  assert.equal(fallen(b, 6), 1)
  const w = attempt(level.members.filter((b) => b.kind === 'brace').map((b) => b.id))
  assert.equal(progress(w), 0)
})
test('FAULT LINE · undo, redo, under-budget win, deterministic replay, reset and unlimited spending', () => {
  const { state: s, edits, reset, advance: tick } = experiment(level)
  const intact = s.world
  const ids = [14, 15, 52, 53, 150, 155]
  ids.forEach((id) => edits('mark', id))
  edits('clear')
  assert.equal(s.count, 0)
  edits('undo')
  assert.equal(s.cost, 1210)
  edits('redo')
  assert.equal(s.count, 0)
  edits('undo')
  function run() {
    reset('sim')
    for (let j = 0; j < 470; j++) tick()
    return s.world.bodies.map((b) => [b.x, b.y, b.a, b.broken])
  }
  const result = run()
  assert.ok(s.success && s.progress >= 65 && s.progress < 75 && s.cost <= s.budget)
  assert.equal(s.best, 1210)
  assert.deepEqual(run(), result)
  reset('plan')
  assert.equal(s.world, intact)
  assert.deepEqual([...s.selected], ids)
  assert.equal(s.world.failures, 0)
  edits('clear')
  for (const id of [9, 10, 42, 43, 61, 62]) edits('mark', id)
  run()
  assert.ok(s.success && s.progress > 72 && s.cost > s.budget)
  assert.equal(s.best, 1210)
})
test('FAULT LINE · widespread failure leaves bounded, persistent wreckage', () => {
  const w = attempt(level.members.filter((b) => b.kind === 'post').map((b) => b.id))
  advance(w, 6)
  assert.ok(w.failures > 100)
  assert.ok(progress(w) > 85)
  assert.equal(w.bodies.length, level.members.length)
  for (const b of w.bodies) {
    assert.ok(b.y >= -6 && b.y < 40 && Math.abs(b.x) < 70)
    assert.ok(Math.hypot(b.vx, b.vy) <= tuning.maxSpeed)
  }
})
test('FAULT LINE · each member has a reachable face at phone and desktop scale', () => {
  for (const [clientWidth, clientHeight] of [
    [390, 844],
    [844, 390],
    [1366, 768],
  ]) {
    const view = viewpoint({ clientWidth, clientHeight })
    const scale = view.update(1)
    for (const b of baseline.bodies) {
      const reachable = [0, 0.22, -0.22, 0.32, -0.32].some((k) => {
        const x = clientWidth / 2 + scale * (b.x + k * b.length * Math.cos(b.a))
        const y =
          clientHeight / 2 -
          scale *
            ((b.y + k * b.length * Math.sin(b.a) - 12) * Math.cos(0.21) -
              frontZ(b) * Math.sin(0.21))
        return view.pick(baseline.bodies, x, y, true) === b.id
      })
      assert.ok(reachable, clientWidth + ' member ' + b.id)
    }
  }
})
