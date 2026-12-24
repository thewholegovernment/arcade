const find = (selector) => document.querySelector(selector)
const control = (name) => find('[data-action=' + name + ']')
const cash = (cost) => '$' + cost

function menu(button, panel) {
  function show(open) {
    button.setAttribute('aria-expanded', String(open))
    panel.hidden = !open
  }
  button.onclick = () => show(panel.hidden)
  document.addEventListener('pointerdown', (event) => {
    if (!panel.hidden && !button.contains(event.target) && !panel.contains(event.target))
      show(false)
  })
  document.addEventListener(
    'keydown',
    (event) => {
      if (!panel.hidden && event.key === 'Escape') {
        event.stopPropagation()
        show(false)
        button.focus({ preventScroll: true })
      }
    },
    true,
  )
  return () => show(false)
}

function setupFullscreen() {
  const screen = find('#fullscreen')
  const root = document.documentElement
  const enter = root.requestFullscreen || root.webkitRequestFullscreen
  const exit = document.exitFullscreen || document.webkitExitFullscreen
  const active = () => document.fullscreenElement || document.webkitFullscreenElement
  if (!enter || !exit) {
    screen.hidden = true
    return
  }
  screen.onclick = async () => {
    try {
      if (active()) await exit.call(document)
      else await enter.call(root)
    } catch {
      // Some embedded browsers expose the API but block fullscreen.
      screen.hidden = true
    }
  }
  function icon() {
    screen.title = active() ? 'Exit fullscreen' : 'Fullscreen'
    screen.setAttribute('aria-label', screen.title)
    screen.querySelector('use').setAttribute('href', active() ? '#shrink-screen' : '#fill-screen')
  }
  for (const e of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(e, icon)
  icon()
}

// Both the inspector and the stress overlay use actual utilization ratios.
// Only write the rounded values to the DOM when the displayed number changes.
function inspector() {
  const panel = find('#inspector'),
    name = find('#partName'),
    detail = find('#partDetail'),
    loadType = find('#loadType'),
    load = find('#load'),
    bend = find('#bending'),
    usage = find('#usage'),
    diagnostic = find('#diagnostic'),
    bar = find('#bar i')
  let id, used, direction, bending, broken, marked
  return (member) => {
    if (!member) {
      if (!panel.hidden) panel.hidden = true
      return
    }
    if (panel.hidden) panel.hidden = false
    if (id !== member.id || marked !== member.selected || broken !== member.broken) {
      id = member.id
      marked = member.selected
      broken = member.broken
      name.textContent = member.name + (broken ? ' · Broken joint' : '')
      detail.textContent =
        member.material + ' · ' + member.length.toFixed(1) + ' m · ' + cash(member.cost)
      panel.classList.toggle('marked', !!marked)
      panel.classList.toggle('broken', !!broken)
      used = direction = bending = null
    }
    const text =
      'Shear ' +
      Math.round(100 * member.shear) +
      '%   ·   Joint ' +
      Math.round(100 * member.connection) +
      '%   ·   Governs — ' +
      member.governing
    if (diagnostic.textContent !== text) diagnostic.textContent = text
    const value = Math.round(member.util * 100)
    if (used !== value) {
      used = value
      usage.textContent = value + '%'
      bar.style.width = Math.min(value, 100) + '%'
      bar.style.backgroundColor = value > 90 ? '#cb4123' : value > 65 ? '#e38b31' : '#418573'
    }
    const axial = Math.round(100 * member.axial)
    if (direction !== axial) {
      direction = axial
      loadType.textContent = axial === 0 ? 'Axial' : axial > 0 ? 'Tension' : 'Compression'
      load.textContent = Math.abs(axial) + '%'
    }
    if (bending !== Math.round(100 * member.bend)) {
      bending = Math.round(100 * member.bend)
      bend.textContent = bending + '%'
    }
  }
}

export function createUI(action) {
  setupFullscreen()
  const closeSettings = menu(find('#settings'), find('#preferences'))
  const hideSpeeds = menu(find('#rate'), find('#speeds'))
  const choices = [...document.querySelectorAll('[data-action=speed]')]
  const hint = find('#hint')
  if (matchMedia('(pointer:fine)').matches) find('#verb').textContent = 'Click'
  for (const button of document.querySelectorAll('[data-action]')) {
    const { action: name, value } = button.dataset
    button.onclick = (event) => {
      if (name === 'speed') hideSpeeds()
      if (event.detail) button.blur()
      action(name, value === undefined ? undefined : Number(value))
    }
  }
  const inspect = inspector()
  const previous = {}
  const progress = find('#progress')
  const progressFill = find('#progressFill')
  const pause = control('pause')
  let learned = false
  return (state) => {
    const sim = state.mode === 'sim'
    if (previous.mode !== state.mode) {
      previous.mode = state.mode
      document.body.dataset.mode = state.mode
      find('#edit').hidden = sim
      control('run').hidden = sim
      find('#transport').hidden = !sim
      control('plan').hidden = !sim
      find('#outcome').hidden = !sim
      find('#countLabel').textContent = sim ? 'Removed' : 'Marked'
      hideSpeeds()
      closeSettings()
    }
    if (previous.goal !== state.goal) {
      previous.goal = state.goal
      if (find('#goal')) find('#goal').textContent = state.goal + '%'
      progressFill.parentNode.style.setProperty('--goal', state.goal + '%')
    }
    if (previous.budget !== state.budget || previous.cost !== state.cost) {
      previous.budget = state.budget
      previous.cost = state.cost
      find('#cost').textContent = cash(state.cost)
      find('#budget').textContent = '/ ' + cash(state.budget)
      find('#cost').classList.toggle('over', state.cost > state.budget)
    }
    if (previous.best !== state.best) {
      previous.best = state.best
      find('#best').textContent = state.best == null ? '—' : cash(state.best)
    }
    if (previous.count !== state.count) {
      previous.count = state.count
      find('#count').textContent = state.count
      control('clear').disabled = state.count === 0
      if (state.count > 0) learned = true
    }
    if (previous.canUndo !== state.canUndo) {
      previous.canUndo = state.canUndo
      control('undo').disabled = !state.canUndo
    }
    if (previous.canRedo !== state.canRedo) {
      previous.canRedo = state.canRedo
      control('redo').disabled = !state.canRedo
    }
    if (previous.stress !== state.stress) {
      previous.stress = state.stress
      control('stress').setAttribute('aria-pressed', state.stress)
      control('stress').title = state.stress ? 'Hide stress (S)' : 'Show stress (S)'
      find('#legend').hidden = !state.stress
    }
    if (previous.fx !== state.fx) {
      previous.fx = state.fx
      control('fx').setAttribute('aria-pressed', state.fx)
    }
    if (previous.ambient !== state.ambient) {
      previous.ambient = state.ambient
      control('ambient').setAttribute('aria-pressed', state.ambient)
    }
    if (sim) {
      // Keep the display below the goal until the threshold is crossed.
      const pct = Math.floor(state.progress)
      if (previous.progress !== pct) {
        previous.progress = pct
        progress.textContent = pct + '%'
        progressFill.style.width = pct + '%'
      }
      if (previous.success !== state.success) {
        previous.success = state.success
        find('#complete').hidden = !state.success
        if (state.success)
          find('#complete').textContent = state.cost <= state.budget ? 'On budget ✓' : 'Goal met'
        find('#outcome').classList.toggle('won', state.success)
      }
      if (previous.speed !== state.speed) {
        previous.speed = state.speed
        for (const choice of choices)
          choice.setAttribute('aria-pressed', Number(choice.dataset.value) === state.speed)
        find('#rate b').textContent = state.speed + '×'
      }
      if (previous.paused !== state.paused) {
        previous.paused = state.paused
        const label = state.paused ? 'Resume' : 'Pause'
        pause.setAttribute('aria-label', label)
        pause.title = label + ' (Space)'
        pause.querySelector('use').setAttribute('href', state.paused ? '#play' : '#pause-icon')
        control('step').disabled = !state.paused
      }
    }
    const hideHint = sim || learned || !!state.inspect
    if (hint.hidden !== hideHint) hint.hidden = hideHint
    inspect(state.inspect)
  }
}
