import { tune as C, TAU, inward } from './physics.js'
import { start, step } from './run.js'
import { renderer } from './view.js'
import * as audio from './audio.js'

const $ = (s) => document.querySelector(s)
const canvas = $('#plate')
const view = renderer($('#sky'), canvas)
const params = new URLSearchParams(location.search)
const seed = Number(params.get('seed') ?? 1) | 0
const sandbox = params.has('sandbox')
const options = {
  sandbox,
  curve: sandbox ? params.get('curve') || 'soft' : 'soft',
  drive: sandbox ? params.get('drive') || 'damped' : 'damped',
}
let screen,
  g,
  owner = null,
  best = 0,
  last,
  bank = 0,
  age = 0,
  elapsed = 0
try {
  best = Number(localStorage.spiralBest) || 0
} catch {}
function save() {
  if (!sandbox)
    try {
      best = Math.max(best, Number(localStorage.spiralBest) || 0)
      localStorage.spiralBest = best
    } catch {}
}
function show(name) {
  screen = document.body.dataset.screen = name
  $('nav').hidden = name === 'hud'
  for (const node of document.querySelectorAll('section')) node.hidden = node.id !== name
  document.activeElement?.blur()
  if (name === 'paused' || name === 'title') audio.silence()
  if (name === 'title') $('#record strong').textContent = best
}

function score() {
  if (sandbox) return
  best = Math.max(best, g.score)
  $('#score').textContent = g.score
  $('#score').toggleAttribute('data-long', g.score >= 1000)
  $('#best strong').textContent = best
}

function launch() {
  g = start(seed, options)
  owner = null
  age = bank = 0
  last = performance.now()
  view.reset(g)
  show('hud')
  $('#score').hidden = $('#best').hidden = sandbox
  score()
}
function begin(id) {
  if (owner !== null || screen === 'paused' || (screen === 'hud' && g.dead)) return
  if (screen === 'hud') {
    sync(performance.now())
    if (g.dead) return
  } else launch()
  audio.unlock()
  owner = id
  audio.reversal(true)
  if (navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.(5)
  view.play(g)
}
function end(id) {
  if (id !== owner || owner === null) return
  if (screen === 'hud' && !g.dead) {
    sync(performance.now())
    if (!g.dead) {
      audio.unlock()
      audio.reversal(false)
    }
  }
  owner = null
}

function pause() {
  if (screen !== 'hud' || g.dead) return
  sync(performance.now())
  if (g.dead) return
  show('paused')
  owner = null
  save()
}
function resume() {
  last = performance.now()
  audio.unlock()
  show('hud')
}
function over() {
  $('#final').textContent = g.score
  $('#final').toggleAttribute('data-long', g.score >= 1000)
  $('#high').textContent = best
  $('#laps').textContent = g.laps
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

// Advance to an input edge under the previous state. The accumulator
// carries a partial physics step through frame and pointer boundaries.
function interval(now) {
  last ??= now
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000))
  last = Math.max(now, last)
  return dt
}
function sync(now) {
  const before = g.score,
    hits = g.hits,
    laps = g.laps
  bank += interval(now)
  while (bank + 1e-9 >= C.dt && !g.dead) {
    step(g, owner !== null)
    view.sample(g)
    bank -= C.dt
  }
  if (g.score !== before) score()
  if (g.laps !== laps) audio.lap(g.laps)
  if (g.hits !== hits) {
    audio.gate(g.chain)
    navigator.vibrate?.(8)
  }
  if (g.dead) {
    owner = null
    audio.death()
    save()
    navigator.vibrate?.(24)
  } else audio.follow(inward(g.p.r), g.p.arc / TAU)
}
function frame(now) {
  if (screen === 'title') {
    elapsed += interval(now)
    view.title(elapsed)
  } else if (screen === 'hud') {
    if (g.dead) {
      age += interval(now)
      if (age >= 0.39) over()
    } else sync(now)
    view.play(g, age)
  }
  requestAnimationFrame(frame)
}
show('title')
requestAnimationFrame(frame)
