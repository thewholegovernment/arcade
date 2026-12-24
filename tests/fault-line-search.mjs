import { levels } from '../games/fault-line/levels/index.js'
import { build, settle, step, remove } from '../games/fault-line/physics.js'
import { progress } from '../games/fault-line/objective.js'
const [, , number, ...plans] = process.argv
const level = levels[number - 1],
  base = settle(build(level))
if (!plans.length)
  console.table(
    base.bodies.map(({ id, name, cost, x, y, locked }) => ({
      id,
      name,
      cost: locked ? 'protected' : cost,
      x,
      y,
    })),
  )
for (const plan of plans.length ? plans : ['']) {
  const ids = plan ? plan.split(',').map(Number) : []
  if (
    ids.some((id) => !base.bodies[id] || base.bodies[id].locked) ||
    new Set(ids).size !== ids.length
  )
    throw Error('Each cut must be unique and selectable')
  const w = structuredClone(base)
  remove(w, ids)
  let peak = 0
  for (let i = 0; i < (ids.length ? Number(process.env.STEPS || 840) : 3600); i++) {
    step(w)
    peak = Math.max(peak, progress(w))
  }
  console.log(
    number,
    plan,
    ids.reduce((sum, id) => sum + w.bodies[id].cost, 0),
    peak.toFixed(2),
    w.failures,
    Math.max(...w.bodies.map((b) => b.util)).toFixed(2),
  )
}
