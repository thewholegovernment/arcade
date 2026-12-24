import { build, settle, remove, step } from './physics.js'
import { starsFor } from './progress.js'
import { progress, assessment } from './objective.js'
import { materials, tuning as T } from './materials.js'

// Immutable settled baseline includes the reaction impulses that balance
// gravity. Replay integrates the same fixed steps from this snapshot.
export function experiment(level, best = null) {
  const original = settle(build(level))
  const history = [{ stages: new Map(), delays: [1, 1] }]
  let monitor,
    schedule = [],
    lastCut = 0
  let cursor = 0
  const state = {
    mode: 'plan',
    world: original,
    selected: new Set(),
    stage: 0,
    ...history[0],
    stageTimes: [0, 1, 2],
    overlay: true,
    view: 'architecture',
    checks: [],
    stars: 0,
    result: null,
    feedback: '',
    cost: 0,
    budget: level.budget,
    best,
    count: 0,
    progress: 0,
    goal: level.goal,
    success: false,
    canUndo: false,
    canRedo: false,
    paused: false,
    speed: 1,
    stress: false,
    time: 0,
    inspect: null,
  }
  function edits(name, id) {
    if (
      state.mode !== 'plan' ||
      (name === 'mark' && (!level.members[id] || level.members[id].locked))
    )
      return
    if (name === 'stage' && level.sequential && [0, 1, 2].includes(id)) {
      state.stage = id
      return
    }
    if (name === 'undo' && cursor > 0) cursor--
    if (name === 'redo' && cursor < history.length - 1) cursor++
    if (
      name === 'mark' ||
      (name === 'delay' && level.sequential) ||
      (name === 'clear' && state.count)
    ) {
      const stages = new Map(state.stages),
        delays = state.delays.slice()
      if (name === 'clear') stages.clear()
      else if (name === 'delay') {
        const [index, seconds] = id
        if (![0, 1].includes(index) || !Number.isFinite(seconds)) return
        delays[index] = Math.max(0.25, Math.min(4, Math.round(seconds * 4) / 4))
      } else if (stages.get(id) === state.stage) stages.delete(id)
      else stages.set(id, state.stage)
      history.splice(++cursor, history.length, { stages, delays })
    }
    state.canUndo = cursor > 0
    state.canRedo = cursor < history.length - 1
    const { stages, delays } = history[cursor]
    state.stages = stages
    state.delays = delays
    state.stageTimes = [0, delays[0], delays[0] + delays[1]]
    state.selected = new Set(stages.keys())
    state.count = state.selected.size
    state.cost = 0
    for (const id of state.selected) state.cost += level.members[id].cost
  }
  function inspect(id) {
    const b = state.world.bodies[id]
    if (!b || b.removed) {
      state.inspect = null
      return
    }
    if (state.inspect?.id !== id) {
      state.inspect = {
        id,
        name: b.name,
        material: materials[b.material].label,
        length: b.length,
        cost: b.cost,
        locked: b.locked,
      }
    }
    const part = state.inspect
    part.util = b.util
    part.axial = b.axial
    part.bend = b.bend
    part.shear = b.shearUtil
    part.connection = b.connection
    part.governing = b.governing
    part.broken = b.broken
    part.selected = state.selected.has(id)
  }
  function evaluate() {
    if (monitor) {
      if (!state.result) monitor(state, state.world.tick - lastCut)
    } else {
      state.progress = progress(state.world)
      if (state.progress >= state.goal) state.result = 'won'
    }
    if (!state.success && state.result === 'won') {
      state.success = true
      state.stars = starsFor(level, state.cost)
      state.best = Math.min(state.best ?? Infinity, state.cost)
    }
  }
  function cut() {
    if (schedule[0]?.tick !== state.world.tick) return false
    remove(state.world, schedule.shift().ids)
    return true
  }
  function reset(mode) {
    Object.assign(state, {
      mode,
      time: 0,
      paused: false,
      success: false,
      progress: 0,
      inspect: null,
      result: null,
      feedback: '',
      stars: 0,
    })
    state.world = mode === 'sim' ? structuredClone(original) : original
    // Keep render caches keyed by the immutable site definition across replays.
    state.world.level = level
    monitor = level.conditions ? assessment(state.world) : null
    if (mode === 'sim') {
      schedule = state.stageTimes
        .map((t, i) => ({
          tick: Math.round(t / T.dt),
          ids: [...state.selected].filter((id) => state.stages.get(id) === i),
        }))
        .filter((group) => group.ids.length)
      lastCut = schedule.at(-1)?.tick ?? 0
      cut()
      evaluate()
    } else if (monitor) monitor(state, 0)
  }
  function advance() {
    step(state.world)
    state.time = state.world.tick * T.dt
    const fired = cut()
    evaluate()
    return fired
  }
  reset('plan')
  return { state, edits, reset, advance, inspect }
}
