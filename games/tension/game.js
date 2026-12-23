import { tune, tension } from './physics.js'
import { start, exchange, step } from './run.js'
import { renderer } from './view.js'
import * as audio from './audio.js'

const $ = (s) => document.querySelector(s)
const canvas = $('canvas')
const view = renderer(canvas)
const params = new URLSearchParams(location.search)
const sandbox = params.has('sandbox')
const seed = Number(params.get('seed') ?? 1) | 0
const screens = ['title', 'hud', 'paused', 'over']
let screen,
  g,
  elapsed = 0.41,
  last,
  accumulator = 0,
  age = 0,
  best = 0
try {
  best = Number(localStorage.tensionBest) || 0
} catch {}

function show(name) {
  screen = document.body.dataset.screen = name
  $('nav').hidden = name === 'hud'
  for (const id of screens) $('#' + id).hidden = id !== name
  document.activeElement?.blur()
  if (name !== 'hud') audio.silence()
  if (name === 'title') {
    view.reset()
    $('#record strong').textContent = best
  }
}

function update() {
  $('#score').textContent = g.score
  $('#best').textContent = sandbox ? 'Sandbox' : 'Best ' + Math.max(best, g.score)
  $('#chain').textContent = g.chain >= 3 && g.m.elapsed < 1.1 ? g.chain + '× flow' : ''
  document.body.dataset.anchor = String(g.m.anchor)
  if (!sandbox && g.score > best) {
    best = g.score
    try {
      localStorage.tensionBest = best
    } catch {}
  }
}
function launch() {
  if (screen === 'hud') {
    if (g.dead) return
    exchange(g)
  } else {
    g = start(seed, sandbox)
    accumulator = age = 0
    view.reset()
    view.sample(g)
    show('hud')
  }
  audio.unlock()
  audio.pluck(g.m.anchor, tension(g.m), g.chain)
  if (navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.(9)
  update()
  view.play(g)
}
function pause() {
  if (screen === 'hud' && !g.dead) show('paused')
}
function resume() {
  if (screen === 'paused') {
    audio.unlock()
    show('hud')
  }
}
function tap() {
  if (screen === 'paused') return
  launch()
}

function icon(id, use, label) {
  $(id + ' use').setAttribute('href', '#' + use)
  $(id).setAttribute('aria-label', label)
}
function soundIcon() {
  icon('#sound', audio.muted ? 'quiet' : 'loud', audio.muted ? 'Enable sound' : 'Mute')
}
function fullscreenIcon() {
  const full = document.fullscreenElement || document.webkitFullscreenElement
  icon('#fullButton', full ? 'exit' : 'full', full ? 'Exit fullscreen' : 'Fullscreen')
}
const root = document.documentElement
const fullscreen = root.requestFullscreen || root.webkitRequestFullscreen
$('#fullButton').hidden = !fullscreen
$('#fullButton').onclick = async (e) => {
  if (e.detail) e.currentTarget.blur()
  try {
    if (document.fullscreenElement || document.webkitFullscreenElement)
      await (document.exitFullscreen || document.webkitExitFullscreen).call(document)
    else await fullscreen.call(root)
  } catch {}
}
for (const name of ['fullscreenchange', 'webkitfullscreenchange'])
  document.addEventListener(name, fullscreenIcon)
$('#sound').onclick = (e) => {
  if (e.detail) e.currentTarget.blur()
  audio.toggle()
  soundIcon()
}
soundIcon()
// Start/retry on first contact, just like the other anchor exchanges.
for (const id of ['start', 'retry', 'restart']) {
  const button = $('#' + id)
  button.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return
    e.preventDefault()
    launch()
  }
  button.onclick = (e) => {
    if (e.detail === 0) launch()
  }
}
$('#pause').onclick = pause
$('#resume').onclick = resume
for (const home of document.querySelectorAll('.home')) home.onclick = () => show('title')

canvas.onpointerdown = (e) => {
  if (!e.isPrimary || e.button !== 0) return
  e.preventDefault()
  tap()
}
addEventListener('contextmenu', (e) => e.preventDefault())
addEventListener('keydown', (e) => {
  if (e.repeat || e.altKey || e.ctrlKey || e.metaKey) return
  if (e.code === 'Space') {
    if (e.target.closest('button:focus-visible')) return
    e.preventDefault()
    if (screen === 'paused') resume()
    else tap()
  } else if (e.key === 'Escape' || e.code === 'KeyP') {
    if (screen === 'paused') resume()
    else pause()
  }
})
addEventListener('blur', pause)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause()
})
addEventListener('resize', () => {
  view.resize()
  if (screen !== 'title') view.play(g, age)
})

function over() {
  $('#cause').textContent = {
    core: 'Core contact',
    slide: 'Moving core',
    rotor: 'Arm contact',
    cut: 'Tether severed',
  }[g.dead.type]
  $('#final').textContent = g.score
  $('#high').textContent = best
  $('#height').textContent = g.height + ' m'
  show('over')
}
function frame(now) {
  const dt = Math.min(0.075, (now - (last ?? now)) / 1000)
  last = now
  if (screen === 'title') {
    elapsed += dt
    view.demo(elapsed)
  } else if (screen === 'hud') {
    if (!g.dead) {
      accumulator += dt
      const prize = g.prize
      while (accumulator + 1e-9 >= tune.dt && !g.dead) {
        step(g)
        view.sample(g)
        accumulator -= tune.dt
      }
      if (g.m.elapsed >= 1.1 && $('#chain').textContent) $('#chain').textContent = ''
      if (g.prize !== prize) {
        audio.collect(g.prize.value)
        update()
      }
      if (g.dead) {
        audio.death()
        navigator.vibrate?.(32)
      } else audio.follow(tension(g.m), (g.m.r * g.m.omega) / tune.maxSpeed)
    } else {
      age += dt
      if (age >= 0.48) over()
    }
    view.play(g, age)
  }
  requestAnimationFrame(frame)
}
show('title')
requestAnimationFrame(frame)
