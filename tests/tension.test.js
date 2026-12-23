import test from 'node:test'
import assert from 'node:assert/strict'
import { start, step, contact, exchange } from '../games/tension/run.js'
import { tune, tension, pair, swap, swing } from '../games/tension/physics.js'
import { course } from '../games/tension/course.js'
import { route } from './tension-route.js'

function wait(g, ticks) {
  for (let i = 0; i < ticks; i++) step(g)
}
function tap(g, ticks) {
  wait(g, ticks)
  exchange(g)
  return { ...g.m.points[g.m.anchor] }
}

test('TENSION · tapping never moves an endpoint, the pivot stays fixed and energy builds', () => {
  const g = start(1, true)
  const initialSpeed = g.m.omega * g.m.r
  for (const ticks of route.slice(0, 12)) {
    const anchor = g.m.anchor
    const fixed = { ...g.m.points[anchor] }
    wait(g, ticks)
    const atSwitch = structuredClone(g.m.points)
    assert.deepEqual(atSwitch[anchor], fixed)
    exchange(g)
    assert.equal(g.m.anchor, 1 - anchor)
    assert.deepEqual(g.m.points, atSwitch)
    assert.ok(g.m.vr < 0)
  }
  assert.ok(g.m.r > 86 && g.m.omega * g.m.r > initialSpeed * 1.35)
  assert.ok(g.height > 120)
  const x = g.m.points[g.m.anchor].x
  const short = tap(g, 35)
  assert.ok(g.m.r < 70 && short.x > x + 50)
  const right = tap(g, 76)
  assert.ok(right.x > short.x + 55)
  const left = tap(g, 155)
  assert.ok(left.x < right.x - 50)
  const down = tap(g, 92)
  assert.ok(down.y < left.y - 30)
  // The next upward alignment is always reachable after reversing.
  for (let i = 0; i < 240 && g.m.points[1 - g.m.anchor].y < down.y + 52; i++) step(g)
  assert.ok(tap(g, 0).y > down.y + 50)
})

test('TENSION · extreme tapping, long swings and mixed transfers stay bounded', () => {
  const m = pair()
  swap(m)
  for (let i = 1; i <= 120 * 60 * 35; i++) {
    if (i < 10000 || i % 63 === 0 || i % 143 === 0) swap(m)
    swing(m)
    assert.ok(m.r >= tune.min && m.r <= tune.max)
    assert.ok(m.omega > 0 && m.omega <= tune.maxOmega)
    assert.ok(tension(m) >= 0 && tension(m) <= 1)
    assert.ok(Math.hypot(m.omega * m.r, m.vr) <= tune.maxSpeed + 1e-6)
    const [a, b] = m.points
    assert.ok(Math.abs(Math.hypot(a.x - b.x, a.y - b.y) - m.r) < 1e-6)
  }
})

test('TENSION · only cutters can hit a clear tether, arms and cores hit either endpoint', () => {
  const m = pair()
  const shape = { x: 0, y: -35, r: 15 }
  for (const type of ['core', 'slide', 'rotor']) {
    const o = { ...shape, type, dx: 46, dy: 0 }
    assert.equal(contact(o, m), undefined)
    for (const p of m.points) {
      o.y = p.y
      assert.equal(contact(o, m), p)
    }
  }
  const blade = { ...shape, type: 'cut' }
  assert.equal(contact(blade, m), blade)
  assert.equal(contact({ ...blade, x: 22 }, m), undefined)
  const arm = { ...shape, type: 'rotor', x: 30, dx: 30, dy: -30, r: 9 }
  assert.equal(contact(arm, m), m.points[0])
})

test('TENSION · spinning, backtracking and tapping in place cannot farm score', () => {
  const g = start()
  wait(g, 2000)
  assert.equal(g.score, 0)
  for (let i = 0; i < 100; i++) exchange(g)
  assert.equal(g.score, 0)
  const world = course(1)
  const stars = world(0, 460, 0, 0).filter((o) => o.type === 'node' && o.row <= 0)
  assert.ok(stars.length > 1 && stars.every((o) => o.hidden))
  const initial = structuredClone(world(0, 460, 10, 0))
  for (let i = 1; i <= 400; i++) assert.ok(world(i * 800, i * 800, 43, 0).length <= 8 * 7 * 4)
  assert.deepEqual(world(0, 460, 10, 0), initial)
  assert.notDeepEqual(course(20)(0, 460, 10, 0), initial)
})

test('TENSION · the 425 m replay threads the moving gates, earns 18 bonus and ends on contact', () => {
  const g = start()
  for (const n of route) tap(g, n)
  assert.equal(g.dead?.type, 'core')
  assert.equal(g.height, 425)
  assert.equal(g.score, 443)
  assert.equal(g.chain, 39)
  const frozen = structuredClone(g.m)
  tap(g, 150)
  assert.deepEqual(g.m, frozen)
})
