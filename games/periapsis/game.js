import { config, hold, limit } from './flight.js'
import { start, step } from './run.js'
import { renderer } from './view.js'
import * as audio from './audio.js'

const $ = (s) => document.querySelector(s)
const canvas = $('#sky')
const view = renderer(canvas)
const params = new URLSearchParams(location.search)
const seed = Number(params.get('seed') ?? 1) | 0
const mode = { B: 'B', C: 'C' }[params.get('mode')?.toUpperCase()] || 'A'
const sandbox = params.has('sandbox')
const practice = sandbox || mode !== 'A'
if (mode !== 'A') {
  const release = mode === 'B' ? 'Release to curve left' : 'Release to go straight'
  $('#instructions p').textContent = release
  $('#instructions p + p').textContent = 'Every press curves right'
  canvas.setAttribute(
    'aria-label',
    'Hold to curve right. ' + release + '. Use touch, mouse or space.',
  )
}
let screen,
  g,
  owner = null,
  best = 0,
  elapsed = 0,
  last,
  bank = 0,
  age = 0
try {
  best = Number(localStorage.periapsisBest) || 0
} catch {}
function show(name) {
  screen = document.body.dataset.screen = name
  $('nav').hidden = name === 'hud'
  for (const node of document.querySelectorAll('section')) node.hidden = node.id !== name
  document.activeElement?.blur()
  if (name === 'paused' || name === 'title') audio.silence()
  if (name === 'title') $('#record strong').textContent = best
}
function score() {
  $('#score').textContent = g.score
  $('#best').textContent = practice
    ? (sandbox ? 'Sandbox ' : 'Mode ') + mode
    : 'Best ' + Math.max(best, g.score)
  if (!practice && g.score > best) best = g.score
}
function save() {
  if (!practice) {
    try {
      best = Math.max(best, Number(localStorage.periapsisBest) || 0)
      localStorage.periapsisBest = best
    } catch {}
  }
}

function launch() {
  g = start(seed, mode, sandbox)
  owner = null
  age = bank = 0
  last = performance.now()
  view.reset()
  show('hud')
  score()
}
function begin(id) {
  if (owner !== null || screen === 'paused' || (screen === 'hud' && g.dead)) return
  if (screen === 'hud') {
    syncFlight(performance.now())
    if (g.dead) return
  } else launch()
  audio.unlock()
  owner = id
  hold(g.p, true)
  audio.turn(g.p.sign)
  if (navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.(7)
  view.play(g)
}
function end(id) {
  if (id !== owner || owner === null) return
  if (screen === 'hud' && !g.dead) syncFlight(performance.now())
  owner = null
  hold(g.p, false)
  if (screen === 'hud' && !g.dead) {
    audio.unlock()
    audio.release(g.p.sign)
  }
}

function pause() {
  if (screen !== 'hud' || g.dead) return
  syncFlight(performance.now())
  if (g.dead) return
  show('paused')
  end(owner)
  save()
}
function resume() {
  last = performance.now()
  audio.unlock()
  show('hud')
}
function over() {
  view.trace($('#trace'))
  $('#final').textContent = g.score
  $('#high').textContent = best
  $('#height').textContent = g.distance + ' m'
  show('over')
}

function icon(id, use, label) {
  $(id + ' use').setAttribute('href', '#' + use)
  $(id).setAttribute('aria-label', label)
}
function soundIcon() {
  icon('#sound', audio.muted ? 'quiet' : 'loud', audio.muted ? 'Enable sound' : 'Mute')
}
const root = document.documentElement
const fullscreen = root.requestFullscreen || root.webkitRequestFullscreen
const isFull = () => document.fullscreenElement || document.webkitFullscreenElement
$('#fullButton').hidden = !fullscreen
$('#fullButton').onclick = async (e) => {
  if (e.detail) e.currentTarget.blur()
  try {
    if (isFull()) await (document.exitFullscreen || document.webkitExitFullscreen).call(document)
    else await fullscreen.call(root)
  } catch {}
}
for (const name of ['fullscreenchange', 'webkitfullscreenchange'])
  document.addEventListener(name, () => {
    icon('#fullButton', isFull() ? 'exit' : 'full', isFull() ? 'Exit fullscreen' : 'Fullscreen')
  })
$('#sound').onclick = (e) => {
  if (e.detail) e.currentTarget.blur()
  audio.toggle()
  soundIcon()
}
soundIcon()
$('#pause').onclick = pause
$('#resume').onclick = resume
$('#restart').onclick = () => {
  audio.unlock()
  launch()
  view.play(g)
}
for (const home of document.querySelectorAll('.home')) home.onclick = () => show('title')

// Capture on the persistent canvas even if a press starts on a button
// that immediately disappears. Ignore parallel pointers and key repeat.
for (const target of [canvas, $('#start'), $('#retry')]) {
  target.onpointerdown = (e) => {
    if (e.button !== 0 || !e.isPrimary) return
    e.preventDefault()
    canvas.setPointerCapture(e.pointerId)
    begin(e.pointerId)
  }
  target.onclick = (e) => {
    if (e.detail === 0) {
      begin('click')
      end('click')
    }
  }
}
for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'])
  addEventListener(name, (e) => end(e.pointerId))
addEventListener('contextmenu', (e) => e.preventDefault())
addEventListener('keydown', (e) => {
  if (e.repeat || e.altKey || e.ctrlKey || e.metaKey) return
  if (e.code === 'Space') {
    if (e.target.closest('button:focus-visible:not(#start):not(#retry)')) return
    e.preventDefault()
    if (screen === 'paused') resume()
    else begin('key')
  } else if (e.key === 'Escape' || e.code === 'KeyP') {
    if (screen === 'paused') resume()
    else pause()
  }
})
addEventListener('keyup', (e) => {
  if (e.code === 'Space') end('key')
})
addEventListener('blur', pause)
addEventListener('pagehide', () => {
  save()
  audio.silence()
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    pause()
    audio.silence()
  }
})
addEventListener('resize', () => {
  view.resize()
  if (screen !== 'title') view.play(g, age)
})

// Assign elapsed time to the old input before switching. A press between
// two frames should not change the whole preceding frame's trajectory.
function interval(now) {
  last ??= now
  const dt = Math.min(0.09, Math.max(0, (now - last) / 1000))
  last = Math.max(now, last)
  return dt
}
function syncFlight(now) {
  const prev = g.score,
    prize = g.prize
  bank += interval(now)
  while (bank + 1e-9 >= config.dt && !g.dead) {
    step(g)
    view.drift(g)
    bank -= config.dt
  }
  if (g.score !== prev) score()
  if (g.prize !== prize) audio.collect(g.chain)
  if (g.dead) {
    owner = null
    audio.death()
    save()
    navigator.vibrate?.(25)
  } else audio.follow(g.p.omega / limit)
}

function frame(now) {
  if (screen === 'title') {
    elapsed += interval(now)
    view.demo(elapsed)
  } else if (screen === 'hud') {
    if (g.dead) {
      age += interval(now)
      if (age >= 0.62) over()
    } else syncFlight(now)
    view.play(g, age)
  }
  requestAnimationFrame(frame)
}
show('title')
requestAnimationFrame(frame)
