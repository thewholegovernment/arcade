import { tune as C, steer, clamp } from './motion.js'
import { start, step } from './run.js'
import { renderer } from './view.js'
import { paintFor } from './ink.js'
import { lab, populate } from './lab.js'
import * as audio from './audio.js'

const $ = (s) => document.querySelector(s)
const canvas = $('#scene')
const view = renderer(canvas)
const params = new URLSearchParams(location.search)
const practice = params.has('lab')
const options = lab(params)
if (options.mode === 'B') {
  $('#start span').textContent = 'Hold to curve'
  $('#release').textContent = 'Release to coast · taps alternate'
} else if (options.mode === 'C') {
  $('#start span').textContent = 'Drag to steer'
  $('#release').textContent = 'Release to coast'
}
let screen,
  g,
  last,
  owner = null,
  elapsed = 0,
  age = 0,
  bank = 0,
  best = 0
try {
  best = Number(localStorage.afterimageBest) || 0
} catch {}
const time = (t) => (t / C.hz).toFixed(2)
function save() {
  if (!g || practice) return
  best = Math.max(best, g.frame)
  try {
    best = Math.max(best, Number(localStorage.afterimageBest) || 0)
    localStorage.afterimageBest = best
  } catch {}
}
function show(name) {
  screen = document.body.dataset.screen = name
  $('nav').hidden = name === 'hud'
  $('header').hidden = name !== 'hud'
  for (const node of document.querySelectorAll('section')) node.hidden = node.id !== name
  document.activeElement?.blur()
  if (name === 'paused' || name === 'title') audio.silence()
  if (name === 'title') {
    $('#record strong').textContent = time(best) + ' s'
    // Drop the last run's full recording when returning to the demo.
    g = null
  }
}
const timer = $('#score'),
  hint = $('#hint')
function hud() {
  timer.textContent = time(g.frame)
  const first = g.copies[0]
  hint.classList.toggle('on', !!first && g.tick < first.delay + 3.15 * C.hz)
}
function count() {
  const n = g.copies.length
  $('#copies span').textContent = n
  document.body.style.setProperty('--ink', paintFor(n || 1).color)
}
function launch() {
  g = start({ ...options, seed: practice ? 43 : Math.floor(Math.random() * 4294967296) })
  if (options.stress) populate(g)
  owner = null
  last = performance.now()
  age = bank = 0
  show('hud')
  $('#best b').textContent = time(best) + ' s'
  $('#best').hidden = practice
  hud()
  count()
  view.resize(g.board)
}
function direction(e) {
  if (options.mode !== 'C' || !e) return null
  return view.aim(g.board, e.clientX, e.clientY - (e.pointerType === 'touch' ? 44 : 0))
}
function begin(id, e) {
  if (owner !== null || screen === 'paused') return
  if (screen === 'hud' && !g.dead) {
    sync(performance.now())
    if (g.dead) return
  } else launch()
  owner = id
  audio.unlock()
  steer(g.p, true, direction(e))
  audio.turn(true)
  view.draw(g, bank)
}
function end(id) {
  if (id !== owner || owner === null) return
  if (screen === 'hud' && !g.dead) {
    sync(performance.now())
    if (!g.dead) {
      steer(g.p, false)
      audio.turn(false)
    }
  }
  owner = null
}
addEventListener('pointermove', (e) => {
  if (options.mode !== 'C' || owner !== e.pointerId) return
  sync(performance.now())
  if (!g.dead) steer(g.p, true, direction(e))
})
function pause() {
  if (screen !== 'hud' || g.dead) return
  sync(performance.now())
  if (g.dead) return
  owner = null
  steer(g.p, false)
  show('paused')
  save()
}
function resume() {
  last = performance.now()
  audio.unlock()
  show('hud')
  $('#best b').textContent = time(best) + ' s'
  view.resize(g.board)
}
function over() {
  document.body.style.setProperty('--ink', paintFor(g.dead.index).color)
  const lag = g.dead.delay / C.hz
  $('#cause strong').textContent = Number(lag.toFixed(2)) + ' seconds'
  $('#final').textContent = time(g.frame)
  $('#high').textContent = time(best) + ' s'
  const n = g.copies.length
  $('#total').textContent = n + ' afterimage' + (n === 1 ? '' : 's')
  $('#gems').textContent = g.bonus ? '✦ ' + g.bonus : ''
  $('#over').classList.toggle('upper', view.low(g))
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
  view.draw(g)
}
for (const home of document.querySelectorAll('.home')) home.onclick = () => show('title')

// Capture on the persistent canvas even if a press starts on a button
// that immediately disappears. Ignore parallel pointers and key repeat.
for (const target of [canvas, $('#start'), $('#retry')]) {
  target.onpointerdown = (e) => {
    if (e.button !== 0 || !e.isPrimary) return
    e.preventDefault()
    canvas.setPointerCapture(e.pointerId)
    begin(e.pointerId, e)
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
  view.resize(g?.board)
  if (screen !== 'title') view.draw(g, bank, age)
  if (screen === 'over') $('#over').classList.toggle('upper', view.low(g))
})

// Advance to an input edge under the previous state. The accumulator
// carries a partial physics step through frame and pointer boundaries.
function interval(now) {
  last ??= now
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000))
  last = Math.max(now, last)
  return dt
}

const previous = {}
function sync(now) {
  previous.tick = g.tick
  previous.count = g.copies.length
  previous.bonus = g.bonus
  previous.near = g.near
  bank += interval(now) * C.hz
  while (bank + 1e-8 >= 1 && !g.dead) {
    step(g)
    bank -= 1
  }
  if (g.tick === previous.tick) return
  hud()
  audio.follow(g, previous)
  if (g.copies.length !== previous.count) {
    count()
    if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(7)
  }
  if (g.dead) {
    owner = null
    save()
  }
}
function frame(now) {
  if (screen === 'title') {
    elapsed += interval(now)
    view.title(elapsed)
  } else if (screen === 'hud') {
    if (g.dead) {
      age += interval(now)
      if (age >= C.impact) over()
    } else sync(now)
    view.draw(g, clamp(bank), age)
  }
  requestAnimationFrame(frame)
}
show('title')
requestAnimationFrame(frame)
