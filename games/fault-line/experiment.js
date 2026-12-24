import { build, settle, remove, step } from './physics.js'
import { progress } from './objective.js'
import { materials, tuning as T } from './materials.js'

// Immutable settled baseline includes the reaction impulses that balance
// gravity. Replay integrates the same fixed steps from this snapshot.
export function experiment(level, best = null) {
  const original = settle(build(level))
  const history = [new Set()]
  let cursor = 0
  const state = {
    mode: 'plan',
    world: original,
    selected: history[0],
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
    if (state.mode !== 'plan' || (name === 'mark' && level.members[id]?.locked)) return
    if (name === 'undo' && cursor > 0) cursor--
    if (name === 'redo' && cursor < history.length - 1) cursor++
    if (name === 'mark' || (name === 'clear' && state.count)) {
      const ids = new Set(state.selected)
      if (name === 'clear') ids.clear()
      else if (ids.has(id)) ids.delete(id)
      else ids.add(id)
      history.splice(++cursor, history.length, ids)
    }
    state.canUndo = cursor > 0
    state.canRedo = cursor < history.length - 1
    state.selected = history[cursor]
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
    state.progress = progress(state.world)
    if (!state.success && state.progress >= state.goal) {
      state.success = true
      state.best = Math.min(state.best ?? Infinity, state.cost)
    }
  }
  function reset(mode) {
    state.mode = mode
    state.time = 0
    state.paused = false
    state.success = false
    state.progress = 0
    state.inspect = null
    if (mode === 'sim') {
      state.world = structuredClone(original)
      remove(state.world, state.selected)
      evaluate()
    } else state.world = original
  }
  function advance() {
    step(state.world)
    state.time = state.world.tick * T.dt
    evaluate()
  }
  return { state, edits, reset, advance, inspect }
}
