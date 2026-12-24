// Search uses the same clock, removal queue and adjudication as a live game.
// Each argument is a separate plan. Example: 6 '1,6|11|16/1/0.5'
import { levels } from '../games/fault-line/levels/index.js'
import { experiment } from '../games/fault-line/experiment.js'
const [, , number, ...plans] = process.argv
const level = levels[number - 1]
if (!level) throw Error('Choose a site from 1 to ' + levels.length)
const game = experiment(level),
  s = game.state
if (!plans.length)
  console.table(
    level.members.map(({ id, name, group, cost, x, y, locked }) => ({
      id,
      name,
      group,
      cost: locked || cost,
      x,
      y,
    })),
  )
for (const plan of plans.length ? plans : ['']) {
  const [cuts, ...delays] = plan.split('/')
  const stages = cuts.split('|')
  if (
    stages.length > (level.sequential ? 3 : 1) ||
    delays.length > 2 ||
    (!level.sequential && delays.length)
  )
    throw Error('This site cannot run that many stages or delays')
  game.reset('plan')
  game.edits('clear')
  if (level.sequential)
    for (let i = 0; i < 2; i++) {
      const seconds = Number(delays[i] ?? 1)
      if (!(seconds >= 0.25 && seconds <= 4 && Number.isInteger(seconds * 4)))
        throw Error('Use quarter seconds from .25 to 4')
      game.edits('delay', [i, seconds])
    }
  stages.forEach((stage, i) => {
    game.edits('stage', i)
    if (!stage) return
    for (const id of stage.split(',').map(Number)) {
      if (!level.members[id] || level.members[id].locked || s.selected.has(id))
        throw Error('Invalid or restricted cut ' + id)
      game.edits('mark', id)
    }
  })
  game.reset('sim')
  let peak = 0,
    decision
  const steps = Number(process.env.STEPS || (plan ? (level.conditions ? 2400 : 960) : 3600))
  for (let i = 0; i < steps; i++) {
    game.advance()
    peak = Math.max(peak, s.progress)
    if (s.result) decision ??= s.time
    if (plan && s.result && !process.env.STEPS) break
  }
  console.log({
    site: level.name,
    plan,
    cost: s.cost,
    stars: s.stars,
    peak: peak.toFixed(2),
    decision,
    feedback: s.feedback || s.result,
    failures: s.world.failures,
    util: Math.max(...s.world.bodies.filter((b) => !b.removed).map((b) => b.util)).toFixed(2),
  })
}
