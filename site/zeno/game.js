import { P, world, step } from './physics.js'
import { levels, tips } from './levels.js'
import * as view from './view.js'
import * as audio from './audio.js'

const $ = (q) => document.querySelector(q)
const canvas = $('canvas'),
  caption = $('#caption')
const pad = (n) => String(n).padStart(2, '0')
let solved = {}
try {
  solved = JSON.parse(localStorage.zeno1) || {}
} catch {}
let g,
  index = 0,
  mode = 'home',
  prior,
  pausedMode,
  field,
  pointer,
  elapsed = 0,
  acc = 0,
  uses = 0,
  heldTime = 0

function show(next) {
  mode = next
  const screen = ['ready', 'play', 'won', 'lost'].includes(mode) ? 'hud' : mode
  for (const s of document.querySelectorAll('section')) s.hidden = s.id !== screen
  $('aside').hidden = screen === 'hud'
  document.body.dataset.mode = mode
}
function say(title, hint) {
  caption.classList.remove('fade')
  $('#caption h1').textContent = title
  $('#caption .hint').textContent = hint
}
function release() {
  pointer = null
  if (!field) return
  field = null
  view.setField(null)
  audio.field(false)
}
function home() {
  release()
  g = null
  view.clear()
  show('home')
  index = levels.findIndex((_, i) => !solved[i])
  if (index < 0) index = 0
  $('#start span').textContent = index ? 'Continue' : 'Begin'
}
function ready(i) {
  release()
  view.clear()
  index = i
  g = world(levels[i])
  acc = uses = heldTime = elapsed = 0
  $('#number').textContent = 'Chamber ' + pad(i + 1)
  say(g.level.name, 'Tap anywhere to start')
  $('#instruction').textContent = g.level.hint
  show('ready')
}
function pause() {
  if (!['ready', 'play'].includes(mode)) return
  pausedMode = mode
  release()
  $('#menu h1').textContent = g.level.name
  $('#tip').textContent = tips[index]
  show('menu')
}
function resume() {
  show(pausedMode)
}
function choose() {
  prior = mode
  release()
  const cards = levels.map((l, i) => {
    const card = document.createElement('button')
    const record = solved[i]
    card.innerHTML = pad(i + 1) + '<small>' + l.name + '</small>'
    if (record) {
      card.className = 'solved'
      card.title =
        'Best: ' +
        record.time.toFixed(2) +
        ' s · ' +
        record.uses +
        ' holds · ' +
        record.held.toFixed(2) +
        ' s frozen'
      card.setAttribute('aria-label', l.name + ', solved, ' + card.title)
    }
    card.onclick = () => ready(i)
    return card
  })
  $('#chambers').replaceChildren(...cards)
  $('#count').textContent = Object.keys(solved).length + ' / ' + levels.length + ' solved'
  show('picker')
}
function finish() {
  elapsed = 0
  release()
  show(g.state)
  if (mode === 'won') {
    const [x, y] = g.level.goal
    view.burst(x, y, '#ffdf92', 66)
    audio.won()
    say('Chamber clear', g.time.toFixed(2) + ' s   ·   ' + uses + (uses === 1 ? ' hold' : ' holds'))
    if (!solved[index] || solved[index].time > g.time) {
      solved[index] = { time: g.time, uses, held: heldTime }
      try {
        localStorage.zeno1 = JSON.stringify(solved)
      } catch {}
    }
  } else {
    view.burst(g.ball.x, g.ball.y, '#ff927c', 24)
    audio.lost()
    say('', 'Try again')
  }
}
function setPoint(e) {
  const rect = $('#stage').getBoundingClientRect()
  field = {
    x: ((e.clientX - rect.left) * 360) / rect.width,
    y: ((e.clientY - rect.top) * 640) / rect.height,
  }
  view.setField(field)
}
document.addEventListener('pointerdown', audio.unlock, { capture: true })
canvas.onpointerdown = (e) => {
  if (e.button !== 0 || pointer != null || !['ready', 'play', 'home'].includes(mode)) return
  if (mode === 'ready') {
    show('play')
    say('', g.level.hint)
  }
  pointer = e.pointerId
  canvas.setPointerCapture(pointer)
  setPoint(e)
  uses++
  audio.field(true)
}
canvas.onpointermove = (e) => {
  if (e.pointerId === pointer) setPoint(e)
}
canvas.onpointerup =
  canvas.onpointercancel =
  canvas.onlostpointercapture =
    (e) => {
      if (e.pointerId === pointer) release()
    }
canvas.oncontextmenu = (e) => e.preventDefault()
// Chromium can suppress a synthesized click just after a drag, even though
// the button received a complete tap. Consume that tap exactly once.
$('#stage').addEventListener(
  'touchend',
  (e) => {
    const button = e.target.closest('button')
    if (!button || !e.cancelable) return
    e.preventDefault()
    const touch = e.changedTouches[0]
    const target = document.elementFromPoint(touch.clientX, touch.clientY)
    if (button.contains(target)) button.click()
  },
  { passive: false },
)
$('#start').onclick = () => ready(index)
$('#retry').onclick = () => ready(index)
$('#pause').onclick = pause
$('#resume').onclick = resume
$('#backButton').onclick = () => show(prior)
document.querySelectorAll('.choose').forEach((b) => (b.onclick = choose))
document.querySelectorAll('.home').forEach((b) => (b.onclick = home))
function icon(id, href, label) {
  $(id + ' use').setAttribute('href', '#' + href)
  $(id).setAttribute('aria-label', label)
}
function muteIcon() {
  icon('#mute', audio.muted ? 'muted' : 'volume', audio.muted ? 'Unmute' : 'Mute')
}
$('#mute').onclick = () => {
  audio.toggle()
  muteIcon()
}
$('#fullscreen').hidden = !document.fullscreenEnabled
$('#fullscreen').onclick = async () => {
  if (document.fullscreenElement) await document.exitFullscreen()
  else await document.documentElement.requestFullscreen()
}
document.onfullscreenchange = () =>
  icon(
    '#fullscreen',
    document.fullscreenElement ? 'shrink' : 'expand',
    document.fullscreenElement ? 'Exit fullscreen' : 'Fullscreen',
  )
document.onvisibilitychange = () => {
  if (document.hidden) {
    release()
    pause()
  }
}
window.onblur = () => {
  release()
  pause()
}
window.onkeydown = (e) => {
  if (e.repeat) return
  if (e.key === 'Escape') {
    if (mode === 'picker') show(prior)
    else if (mode === 'menu') resume()
    else pause()
  }
  if (e.key.toLowerCase() === 'r' && !$('#hud').hidden) ready(index)
}
let last
function frame(now) {
  const dt = last == null ? 0 : Math.max(0, Math.min(0.1, (now - last) / 1000))
  last = now
  if (mode === 'play') {
    acc += dt
    while (acc + 1e-9 >= P.dt && mode === 'play') {
      acc -= P.dt
      if (field) heldTime += P.dt
      step(g, field)
      view.record(g)
      if (g.hits.length) audio.impact(g.hits[0].power)
      if (g.tick) audio.tick()
      if (g.state !== 'running') finish()
    }
    if (mode === 'play' && g.time > 2.4) caption.classList.add('fade')
  } else if (mode === 'won' || mode === 'lost') {
    elapsed += dt
    if (mode === 'lost' && elapsed > 0.68) ready(index)
    if (mode === 'won' && elapsed > 1.55) {
      if (index < levels.length - 1) ready(index + 1)
      else {
        const complete = levels.every((_, i) => solved[i])
        $('#end h1').textContent = complete ? 'Time mastered' : 'Chamber clear'
        $('#end .hint').textContent = Object.keys(solved).length + ' / ' + levels.length + ' solved'
        show('end')
      }
    }
  }
  if (!['menu', 'picker', 'end'].includes(mode)) view.draw(g, dt)
  requestAnimationFrame(frame)
}
home()
muteIcon()
requestAnimationFrame(frame)
