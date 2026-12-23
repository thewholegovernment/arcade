import { C } from './tuning.js'
import { create, step, depth, mass } from './physics.js'
import * as view from './view.js'
import * as audio from './audio.js'

const $ = (s) => document.querySelector(s)
const canvas = $('canvas')
const param = new URLSearchParams(location.search).get('seed')
let mode = 'title',
  g = null,
  hand = null,
  space = false,
  last,
  acc = 0,
  fade = 0,
  best = 0,
  high = 0
try {
  best = Number(localStorage.fluxDepth) || 0
  high = Number(localStorage.fluxScore) || 0
} catch {}
function show(state) {
  mode = state
  document.body.dataset.screen = mode
  for (const s of document.querySelectorAll('section')) s.hidden = s.id !== mode
  $('#tools').hidden = mode === 'hud'
  hand = null
  space = false
  audio.airspeed(0)
}
function title() {
  view.reset()
  g = null
  $('#record span').textContent = 'Best  ' + best + ' m'
  show('title')
}
function start() {
  g = create(param === null ? Math.floor(Math.random() * 4294967296) : Number(param))
  acc = 0
  fade = 0
  view.reset()
  show('hud')
  $('#best').textContent = 'Best ' + best + ' m'
  hud()
}
function hud() {
  const m = mass(g)
  if ($('#depth').textContent !== String(depth(g))) $('#depth').textContent = depth(g)
  if ($('#mass').getAttribute('aria-valuenow') !== String(m)) {
    $('#mass i').style.transform = 'scaleX(' + m / C.maximum + ')'
    $('#mass').classList.toggle('low', m <= 12)
    $('#mass').setAttribute('aria-valuenow', m)
  }
  const s = g.sections.find((s) => !s.scored)
  const ready = s && s.y - g.y < 324
  let cue = ''
  if (ready && !g.dead) {
    if ((s.index === 0 || s.index === 2 || s.index === 3) && !g.solid) cue = 'Hold to solidify'
    if ((s.index === 1 || s.index === 7) && g.held) cue = 'Release to flow'
    if (s.name === 'mill' && g.solid && g.y < s.y) cue = 'Release to flow'
    if (s.returns >= 2 && g.solid && g.y < s.y + 120) cue = 'Release to flow'
    if ((s.exit || s.name === 'switch') && g.y > s.y + 32 && g.solid && g.vy < 70)
      cue = 'Release to flow'
  }
  if ($('#cue').textContent !== cue) $('#cue').textContent = cue
}
function pause() {
  if (mode === 'hud' && !g.dead) show('paused')
}
function finish() {
  show('over')
  best = Math.max(best, depth(g))
  high = Math.max(high, g.score)
  try {
    localStorage.fluxDepth = best
    localStorage.fluxScore = high
  } catch {}
  $('#cause').textContent = g.dead
  $('#final').textContent = depth(g)
  const results = document.querySelectorAll('#results b')
  results[0].textContent = g.score
  results[1].textContent = best + ' m'
  results[2].textContent = high
}
function icon(id, ref, label) {
  $(id + ' use').setAttribute('href', '#' + ref)
  $(id).setAttribute('aria-label', label)
}
function volume() {
  icon('#sound', audio.muted ? 'quiet' : 'loud', audio.muted ? 'Unmute' : 'Mute')
}
$('#sound').onclick = () => {
  audio.toggle()
  volume()
}
$('#fullscreen').hidden = !document.fullscreenEnabled
$('#fullscreen').onclick = () => {
  if (document.fullscreenElement) document.exitFullscreen()
  else document.documentElement.requestFullscreen()
}
document.onfullscreenchange = () =>
  icon(
    '#fullscreen',
    document.fullscreenElement ? 'exit' : 'full',
    document.fullscreenElement ? 'Exit fullscreen' : 'Fullscreen',
  )
for (const s of ['#start', '#retry', '#restart']) $(s).onclick = start
$('#pause').onclick = pause
$('#resume').onclick = () => show('hud')
document.querySelectorAll('.home').forEach((b) => (b.onclick = title))
document.addEventListener('pointerdown', audio.unlock, { capture: true })
// On touchscreens a quick tap following a drag can lack a native click.
$('main').addEventListener(
  'touchend',
  (e) => {
    const b = e.target.closest('button')
    if (!b || !e.cancelable) return
    e.preventDefault()
    const p = e.changedTouches[0]
    if (b.contains(document.elementFromPoint(p.clientX, p.clientY))) b.click()
  },
  { passive: false },
)
canvas.onpointerdown = (e) => {
  if (e.button !== 0 || hand !== null) return
  if (mode === 'over') {
    start()
    return
  }
  if (mode !== 'hud' && mode !== 'title') return
  canvas.setPointerCapture(e.pointerId)
  hand = e.pointerId
}
canvas.onpointerup =
  canvas.onpointercancel =
  canvas.onlostpointercapture =
    (e) => {
      if (e.pointerId === hand) hand = null
    }
canvas.oncontextmenu = (e) => e.preventDefault()
window.onkeydown = (e) => {
  if (e.repeat) return
  audio.unlock()
  if (e.code === 'Space') {
    e.preventDefault()
    if (mode === 'over') start()
    else if (mode === 'title' || mode === 'hud') space = true
  }
  if (e.code === 'Enter' && e.target === document.body) {
    if (mode === 'title' || mode === 'over') start()
    else if (mode === 'paused') show('hud')
  }
  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (mode === 'paused') show('hud')
    else pause()
  }
}
window.onkeyup = (e) => {
  if (e.code === 'Space') space = false
}
window.onblur = () => {
  space = false
  hand = null
  pause()
}
document.onvisibilitychange = () => {
  if (document.hidden) window.onblur()
}

function update(now) {
  const dt = last == null ? 0 : Math.min(0.08, Math.max(0, (now - last) * 0.001))
  last = now
  const held = hand !== null || space
  if (mode === 'title') {
    const state = held ? 'solid' : 'liquid'
    if (document.body.dataset.state !== state) {
      document.body.dataset.state = state
      audio.sound(held ? 'lock' : 'flow')
    }
  } else if (mode === 'hud') {
    acc += dt
    if (!g.dead) {
      while (acc + 1e-8 >= C.step && !g.dead) {
        step(g, held)
        acc -= C.step
        view.record(g)
        for (const e of g.events) audio.sound(e.kind, e.power)
        if (g.ticks % 84 === 0 && g.active.some((m) => m.motion)) audio.sound('machine')
      }
      audio.airspeed(g.vy)
      hud()
    } else if ((fade += dt) > 0.54) finish()
  }
  const overlay = mode === 'over' || mode === 'paused'
  view.render(g, overlay ? 0 : dt, held, overlay)
  requestAnimationFrame(update)
}
title()
volume()
requestAnimationFrame(update)
