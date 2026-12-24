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
    if (
      !button.hidden &&
      !panel.hidden &&
      !button.contains(event.target) &&
      !panel.contains(event.target)
    )
      show(false)
  })
  document.addEventListener(
    'keydown',
    (event) => {
      if (!button.hidden && !panel.hidden && event.key === 'Escape') {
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
  let id, used, direction, bending, broken, marked, stage
  return (member, assignment) => {
    if (!member) {
      if (!panel.hidden) panel.hidden = true
      return
    }
    if (panel.hidden) panel.hidden = false
    if (
      id !== member.id ||
      marked !== member.selected ||
      broken !== member.broken ||
      stage !== assignment
    ) {
      stage = assignment
      panel.classList.toggle('locked', !!member.locked)
      find('#part use').setAttribute('href', member.locked ? '#padlock' : '#beam')
      id = member.id
      marked = member.selected
      broken = member.broken
      name.textContent =
        member.name + (broken ? ' · Broken joint' : stage != null ? ' · Stage ' + (stage + 1) : '')
      detail.textContent =
        member.locked ||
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

// Keep the compact summary visible even when the checklist is closed.
function objectives() {
  const goalButton = find('#goals'),
    tally = find('#tally'),
    note = find('#feedback'),
    detail = find('#resultDetail')
  const checklist = find('#checklist')
  const close = menu(goalButton, checklist)
  const requirements = find('#conditions')
  const targets = find('#targets')
  let level, oldSummary, oldText, single, timer
  function update(state, sim) {
    if (!level) {
      level = state.world.level
      single = [{ label: level.description }]
      find('#expert').textContent = cash(level.expert)
      for (const label of [
        'Complete every objective',
        'Spend ' + cash(level.budget) + ' or less',
        'Spend ' + cash(level.expert) + ' or less',
      ]) {
        const item = document.createElement('li')
        item.textContent = label
        targets.append(item)
      }
    }
    single[0].ok = state.success
    const checks = state.checks?.length ? state.checks : single
    const met = checks.reduce((n, c) => n + Number(c.ok), 0)
    const failed = state.result === 'lost'
    const text = sim && !state.success ? state.feedback || '' : ''
    if (text !== oldText) {
      oldText = text
      note.textContent = text
      note.hidden = !text
      clearTimeout(timer)
      if (text) timer = setTimeout(() => (note.hidden = true), 4500)
    }
    const summary = met + '/' + checks.length
    const type = failed ? 'failed' : state.success ? 'passed' : sim ? 'running' : ''
    if (oldSummary !== summary + type) {
      oldSummary = summary + type
      tally.textContent = summary
      document.body.dataset.outcome = type
    }
    if (checklist.hidden) return
    const status = state.success
      ? '★'.repeat(state.stars) + ' Completed for ' + cash(state.cost)
      : text
    if (detail.textContent !== status) detail.textContent = status
    while (requirements.children.length < checks.length)
      requirements.append(document.createElement('li'))
    checks.forEach(({ ok, label, reason, value, culprit }, i) => {
      const item = requirements.children[i]
      const missed = failed || culprit != null
      const status = ok ? 'met' : missed ? 'missed' : 'open'
      const message = missed && reason ? reason : label + (value ? ' · ' + value : '')
      if (item.textContent !== message) item.textContent = message
      if (item.className !== status) item.className = status
    })
    const award = state.success ? 'met' : 'open'
    const classes = [
      failed ? 'missed' : award,
      state.cost <= state.budget ? award : 'missed',
      state.cost <= level.expert ? award : 'missed',
    ]
    classes.forEach((name, i) => {
      if (targets.children[i].className !== name) targets.children[i].className = name
    })
  }
  // Planning has no animation loop, so opening must refresh independently.
  let current
  goalButton.addEventListener('click', () => {
    if (current) update(current, current.mode === 'sim')
  })
  return {
    close,
    draw(state, sim) {
      current = state
      update(state, sim)
    },
  }
}

function timeline() {
  const container = find('#sequence')
  if (!document.body.classList.contains('sequential')) return null
  const toggle = find('#stages')
  const collapse = menu(toggle, container)
  find('#stageHelp').hidden = false
  const buttons = [...container.querySelectorAll('[data-action=stage]')]
  const rows = [...container.querySelectorAll('#delays div')]
  const close = menu(find('#timing'), find('#delays'))
  find('#timed').onclick = close
  let oldPlan, oldMode, oldActive
  const counts = [0, 0, 0]
  return (state, sim) => {
    if (sim !== oldMode) {
      close()
      collapse()
    }
    toggle.hidden = sim
    toggle.querySelector('sup').textContent = state.stage + 1
    const times = state.stageTimes
    if (oldPlan !== state.stages) {
      counts.fill(0)
      for (const i of state.stages.values()) counts[i]++
    }
    // Empty stages don't fire, so highlight only real interventions on playback.
    const active = sim
      ? times.reduce((n, time, i) => (state.time >= time && counts[i] ? i : n), -1)
      : state.stage
    if (oldPlan === state.stages && oldMode === sim && oldActive === active) return
    oldPlan = state.stages
    oldMode = sim
    oldActive = active
    find('#timing').hidden = sim
    buttons.forEach((button, i) => {
      const t = times[i] + ' s'
      const cuts = counts[i] + ' cut' + (counts[i] === 1 ? '' : 's')
      button.querySelector('small').textContent = cuts
      button.querySelector('span').textContent = t
      button.title = 'Stage ' + (i + 1) + ' · ' + cuts + ' at ' + t
      button.setAttribute('aria-label', button.title)
      button.setAttribute('aria-pressed', active === i)
      button.disabled = sim
      button.classList.toggle('elapsed', sim && i < active)
    })
    rows.forEach((row, i) => {
      row.querySelector('output').textContent = state.delays[i] + ' s'
      row.querySelector('button').disabled = state.delays[i] <= 0.25
      row.querySelector('button:last-child').disabled = state.delays[i] >= 4
    })
  }
}

export function createUI(action) {
  const checks = objectives()
  const stages = timeline()
  const views = find('#views')
  const building = document.body.classList.contains('building')
  const viewButton = find('#viewMenu')

  control('overlay').hidden = !building
  const closeViews = menu(viewButton, views)
  const strip = find('#strip')
  const more = find('#more')
  const home = control('home')
  function arrange() {
    // Reserve room for the widest playback and planning states, even before marking.
    if (find('#hud').hidden) return
    const room = strip.parentElement.clientWidth - (find('#dock').offsetTop === 0 ? 348 : 0)
    const compact = building && room < 525
    viewButton.hidden = !compact
    views.classList.toggle('popup', compact)
    closeViews()
    views.hidden = compact
    for (const [id, before, minimum] of [
      ['previous', 'h1', 455],
      ['next', '#goals', 455],
      ['fullscreen', null, 395],
    ]) {
      const item = find('#' + id)
      if (room < minimum) more.append(item)
      else strip.insertBefore(item, before ? find(before) : null)
    }
    if (room < 274) more.append(home)
    else strip.insertBefore(home, find('#settings'))
  }
  arrange()
  addEventListener('resize', arrange)
  views.addEventListener('click', () => {
    if (!viewButton.hidden) closeViews()
  })
  const intro = find('#intro')
  function dismiss() {
    intro.hidden = true
  }
  document.addEventListener('pointerdown', dismiss, { once: true })
  document.addEventListener('keydown', dismiss, { once: true })
  intro.onclick = dismiss
  function cinema(on) {
    document.body.classList.toggle('cinema', on)
    find('#hud').hidden = on
    find('#restore').hidden = !on
    window.dispatchEvent(new Event('resize'))
  }
  find('#hideHUD').onclick = () => cinema(true)
  find('#restore').onclick = () => cinema(false)
  setupFullscreen()
  const closeSettings = menu(find('#settings'), find('#preferences'))
  const hideSpeeds = menu(find('#rate'), find('#speeds'))
  const choices = [...document.querySelectorAll('[data-action=speed]')]

  for (const button of document.querySelectorAll('[data-action]')) {
    const { action: name, value } = button.dataset
    button.onclick = (event) => {
      if (name === 'speed') hideSpeeds()
      if (event.detail) button.blur()
      if (name === 'view') action('view', value)
      else if (name === 'delay')
        action('delay', [
          Number(value),
          previous.delays[Number(value)] + Number(button.dataset.delta),
        ])
      else action(name, value === undefined ? undefined : Number(value))
    }
  }
  const inspect = inspector()
  const previous = {}
  const progress = find('#progress')
  const progressFill = find('#progressFill')
  const pause = control('pause')

  return (state) => {
    const sim = state.mode === 'sim'
    if (previous.mode !== state.mode) {
      if (!previous.mode) {
        const l = state.world.level
        intro.querySelector('span').textContent =
          l.conditions?.map((c) => c.label).join(' · ') ?? l.description
        intro.hidden = false
        setTimeout(dismiss, 3000)
      } else dismiss()
      if (!sim && find('#hud').hidden) cinema(false)
      find('#ledger').hidden = sim
      checks.close()
      previous.mode = state.mode
      document.body.dataset.mode = state.mode
      find('#edit').hidden = sim
      control('run').hidden = sim
      find('#transport').hidden = !sim
      control('plan').hidden = !sim
      find('#outcome').hidden = !sim
      find('#countLabel').textContent = sim && !stages ? 'Removed' : 'Marked'
      hideSpeeds()
      closeSettings()
    }
    previous.delays = state.delays
    checks.draw(state, sim)
    stages?.(state, sim)
    if (previous.view !== state.view) {
      previous.view = state.view
      find('#viewMenu use').setAttribute(
        'href',
        state.stress ? '#stress-meter' : state.view === 'structure' ? '#frame' : '#building',
      )
      document.body.dataset.view = state.view
      for (const button of views.querySelectorAll('[data-action=view]'))
        button.setAttribute('aria-pressed', button.dataset.value === state.view)
    }
    if (previous.overlay !== state.overlay) {
      previous.overlay = state.overlay
      control('overlay').setAttribute('aria-pressed', state.overlay)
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
      find('#expert').classList.toggle('over', state.cost > state.world.level.expert)
    }
    if (previous.best !== state.best) {
      previous.best = state.best
      find('#best').textContent = state.best == null ? '—' : cash(state.best)
    }
    if (previous.count !== state.count) {
      previous.count = state.count
      find('#count').textContent = state.count
      control('clear').disabled = state.count === 0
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
      clearTimeout(previous.legendTimer)
      if (state.stress)
        previous.legendTimer = setTimeout(() => (find('#legend').hidden = true), 3200)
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
          find('#complete').textContent =
            '★'.repeat(state.stars) + ' ' + ['', 'Complete', 'On budget', 'Expert'][state.stars]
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

    inspect(state.inspect, stages && state.stages.get(state.inspect?.id))
  }
}
