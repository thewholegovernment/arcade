import { record, complete } from './progress.js'
import { tuning } from './materials.js'
import { rendering } from './render.js'
import { experiment } from './experiment.js'
import { createUI } from './ui.js'
import { controls } from './controls.js'
import { mixer } from './audio.js'

function read(key) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
function save(key, value) {
  try {
    localStorage.setItem(key, value)
  } catch {}
}
export async function play(level) {
  const canvas = document.querySelector('#scene')
  const scene = await rendering(canvas, level)
  const { view, effects } = scene
  const game = experiment(level, record(level).cost ?? null)
  const { state } = game
  state.overlay = false
  for (const key of ['fx', 'ambient'])
    state[key] = (read('fault' + key) ?? read('arcadeAudio')) !== 'off'
  const audio = mixer(state)
  const ui = createUI(action)
  let last,
    bank = 0,
    dirty = true,
    hover = -1,
    inspected = -1,
    saved = false,
    spilled = false
  function step() {
    if (game.advance()) audio.play('snap', 1.25, 0.86)
    const events = state.world.events
    const tank = state.world.bodies[level.objective?.target]
    if (tank?.reservoir && !spilled && tank.y < tank.reservoir.spillHeight) {
      spilled = true
      for (const side of [-1, 1])
        events.push({
          type: 'water',
          id: tank.id,
          tick: state.world.tick,
          x: tank.x + side * 2.5,
          y: tank.y - 2.25,
          power: 4,
        })
    }
    for (const e of events) {
      effects.emit(e)
      audio.event(e)
    }
    events.length = 0
  }
  function sync() {
    if (state.success && !saved) {
      complete(level, state)
      saved = true
    }
    game.inspect(hover >= 0 ? hover : inspected)
    ui(state)
  }
  function action(name, value) {
    const sim = state.mode === 'sim'
    if (name !== 'hover') audio.unlock()
    if (name === 'space') name = sim ? 'pause' : 'run'
    if (name === 'run' || name === 'plan' || (name === 'replay' && sim)) {
      game.reset(name === 'plan' ? 'plan' : 'sim')
      effects.clear()
      saved = spilled = false
      inspected = hover = -1
      bank = 0
      last = performance.now()
      if (name !== 'plan' && [...state.stages.values()].includes(0)) audio.play('snap', 1.25, 0.86)
    } else if (name === 'hover' || name === 'inspect' || name === 'tap') {
      const id = value ? view.pick(state.world.bodies, value.x, value.y, value.touch) : -1
      if (name === 'hover') {
        canvas.style.cursor = id < 0 ? 'grab' : 'pointer'
        if (id === hover) return
        hover = id
      } else {
        inspected = name === 'tap' && value.touch && !level.members[id]?.locked ? -1 : id
        if (id >= 0 && name === 'tap' && !sim && !level.members[id].locked) {
          game.edits('mark', id)
          audio.play('timber', 0.44, state.selected.has(id) ? 1.3 : 1)
        }
      }
    } else if (name === 'dismiss') {
      inspected = hover = -1
    } else if (name === 'zoom') view.magnify(value)
    else if (name === 'home') view.home()
    else if (name === 'view' || name === 'stress') {
      state.view = name === 'stress' ? (state.stress ? 'architecture' : 'stress') : value
      state.stress = state.view === 'stress'
    } else if (name === 'overlay') state.overlay = !state.overlay
    else if (name === 'fx' || name === 'ambient') {
      state[name] = !state[name]
      save('fault' + name, state[name] ? 'on' : 'off')
      audio.levels()
    } else if (sim) {
      if (name === 'pause') {
        state.paused = !state.paused
        last = performance.now()
      }
      if (name === 'step' && state.paused) step()
      if (name === 'speed') state.speed = value
    } else game.edits(name, value)
    dirty = true
    sync()
  }
  controls(canvas, view, action, audio.unlock)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state.mode === 'sim') state.paused = true
    last = performance.now()
    sync()
  })
  function frame(now) {
    const dt = Math.min(0.15, Math.max(0, (now - (last ?? now)) / 1000))
    last = now
    if (state.mode === 'sim' && !state.paused) {
      bank += dt * state.speed
      while (bank >= tuning.dt - 1e-9) {
        step()
        bank -= tuning.dt
      }
      sync()
    }
    scene.draw(state, dt, hover, dirty)
    dirty = false
    requestAnimationFrame(frame)
  }
  sync()
  requestAnimationFrame(frame)
}
