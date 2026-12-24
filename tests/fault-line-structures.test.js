import test from 'node:test'
import assert from 'node:assert/strict'
import { builder } from '../games/fault-line/bridge.js'
import { build, settle, step, remove } from '../games/fault-line/physics.js'
import { tuning } from '../games/fault-line/materials.js'

function advance(world, seconds) {
  for (let i = 0; i < Math.round(seconds / tuning.dt); i++) step(world)
}

test('FAULT LINE · pinned beam shares its weight equally without end moments', () => {
  const level = builder()
  const { add, node } = level
  add('tie', node(0, 0, true), node(6, 0, true))
  const w = settle(build(level))
  const beam = w.bodies[0]
  const halfWeight = (beam.mass * tuning.gravity) / 2
  for (const end of beam.ends) {
    // Joint reactions are stored as impulses per step.
    assert.ok(Math.abs(end.fy / tuning.dt - halfWeight) < 0.001)
    assert.equal(end.m, 0)
  }
  assert.ok(beam.y < 0 && beam.y > -0.01)
  assert.equal(w.failures, 0)
})

test('FAULT LINE · a triangle transfers compression through its sides and tension through its tie', () => {
  const level = builder()
  const { add, node } = level
  const a = node(0, 0, true),
    b = node(6, 0),
    peak = node(3, 4)
  add('tie', a, b)
  add('brace', a, peak)
  add('brace', b, peak)
  // The right end bears on a post so the lower tie resists spreading.
  add('post', node(6, -3, true), b)
  const w = settle(build(level))
  const [tie, left, right, post] = w.bodies
  assert.ok(tie.axial > 0)
  assert.ok(left.axial < 0 && right.axial < 0 && post.axial < 0)
  assert.ok(Math.abs(left.axial - right.axial) < 0.002)
  assert.equal(w.failures, 0)
})

function frame() {
  const level = builder()
  const { add, node } = level
  const a = node(0, 0, true),
    b = node(6, 0, true),
    c = node(0, 4),
    d = node(6, 4)
  add('post', a, c)
  add('post', b, d)
  add('sill', c, d)
  level.terrain = [
    [-10, 0],
    [16, 0],
  ]
  return level
}

test('FAULT LINE · a diagonal reduces both sway and post bending under the same side impact', () => {
  function push(braced) {
    const level = frame()
    if (braced) level.add('brace', level.nodes[0], level.nodes[3])
    const w = settle(build(level))
    const [post, , sill] = w.bodies
    sill.vx = 3
    let sway = 0,
      bending = 0
    for (let i = 0; i < 1 / tuning.dt; i++) {
      step(w)
      sway = Math.max(sway, Math.abs(sill.x - sill.x0))
      bending = Math.max(bending, post.bend)
    }
    assert.equal(w.failures, 0)
    return { sway, bending }
  }
  const free = push(false),
    braced = push(true)
  assert.ok(free.sway > 0.03)
  assert.ok(braced.sway < free.sway * 0.5)
  assert.ok(braced.bending < free.bending)
})

test('FAULT LINE · doubling unsupported post length quarters the buckling limit', () => {
  function pillar(height) {
    const level = builder()
    level.add('post', level.node(0, 0, true), level.node(0, height))
    return settle(build(level)).bodies[0]
  }
  const short = pillar(15),
    tall = pillar(30)
  assert.ok(Math.abs(short.compression / tall.compression - 4) < 0.001)
  assert.equal(short.tension, tall.tension)
  assert.ok(short.axial < 0 && !short.broken)
  assert.ok(tall.mass * tuning.gravity > tall.compression)
  assert.ok(tall.broken && tall.vy < 0)
})

test('FAULT LINE · a falling beam can rest on the frame or break through and pile up on the ground', () => {
  function drop(y) {
    const level = frame()
    level.add('deck', level.node(1, y), level.node(5, y))
    const w = build(level)
    advance(w, 2.5)
    const [post, , sill, deck] = w.bodies
    assert.ok(w.events.some((e) => e.type === 'hit'))
    assert.ok(deck.y - sill.y > (deck.width + sill.width) / 2 - 0.02)
    assert.ok(post.y > 1.9 && !post.broken)
    return sill
  }
  const low = drop(5),
    high = drop(9)
  assert.ok(low.y > 3.9 && !low.broken)
  assert.ok(high.broken && high.y > 0.1 && high.y < 0.3)
})

test('FAULT LINE · removing a middle support overloads the deck before the outer posts fail', () => {
  const level = builder()
  const { node, add } = level
  const tops = [-9, 0, 9].map((x) => node(x, 5))
  for (const top of tops) add('post', node(top.x, 0, true), top)
  add('deck', tops[0], tops[1])
  add('deck', tops[1], tops[2])
  const w = settle(build(level))
  const [outer, center, , deck] = w.bodies
  const initialLoad = outer.util
  assert.equal(w.failures, 0)
  remove(w, [center.id])
  advance(w, 0.3)
  assert.equal(w.failures, 0)
  assert.ok(outer.util > initialLoad * 2)
  assert.ok(deck.bend > 1 && deck.y < deck.y0)
  assert.ok(deck.ends.some((e) => e.damage > 0 && e.damage < 1))
  advance(w, 1)
  const failures = w.events.filter((e) => e.type === 'break' || e.type === 'snap')
  const firstDeck = failures.find((e) => e.id === deck.id)
  const firstPost = failures.find((e) => e.id === outer.id)
  assert.ok(firstDeck && firstPost && firstDeck.tick < firstPost.tick)
  assert.ok(deck.y < deck.y0 - 2)
})

test('FAULT LINE · timber floats while a rail sinks to the bed', () => {
  const level = builder()
  const { node, add } = level
  level.water = 0
  level.terrain = [
    [-8, -4],
    [8, -4],
  ]
  add('sill', node(-5, 2), node(-1, 2))
  add('rail', node(1, 2), node(5, 2))
  const w = build(level)
  advance(w, 4)
  const [wood, steel] = w.bodies
  assert.ok(Math.abs(wood.y - level.water) < wood.width / 2)
  assert.ok(steel.y > -4 && steel.y < -3.8)
  for (const b of w.bodies) assert.ok(w.events.some((e) => e.type === 'water' && e.id === b.id))
})
