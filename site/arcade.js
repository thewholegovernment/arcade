const glyphs = {
  S: [31, 48, 48, 30, 3, 3, 62],
  E: [63, 48, 48, 62, 48, 48, 63],
  L: [48, 48, 48, 48, 48, 48, 63],
  C: [30, 51, 48, 48, 48, 51, 30],
  T: [63, 12, 12, 12, 12, 12, 12],
  G: [31, 48, 48, 55, 51, 51, 30],
  A: [30, 51, 51, 63, 51, 51, 51],
  M: [99, 119, 127, 107, 99, 99, 99],
}
const title = document.querySelector('#title')
let path = '',
  x = 0
for (const c of 'SELECT GAME') {
  const width = c === 'M' ? 7 : 6
  glyphs[c]?.forEach((row, y) => {
    for (let i = 0; i < width; i++)
      if (row & (1 << (width - 1 - i))) path += 'M' + (x + i) + ' ' + y + 'h1v1h-1Z'
  })
  x += c === ' ' ? 4 : width + 1
}
title.setAttribute('viewBox', '0 0 ' + (x - 1) + ' 7')
title.innerHTML = '<path d="' + path + '"/>'

const sky = document.querySelector('#sky')
function stars() {
  const ctx = sky.getContext('2d')
  sky.width = innerWidth
  sky.height = innerHeight
  for (let i = 0; i < (innerWidth * innerHeight) / 3600; i++) {
    const x = Math.floor(Math.random() * innerWidth),
      y = Math.floor(Math.random() * innerHeight)
    const r = Math.random() < 0.25 ? 2 : 1
    ctx.fillStyle = i % 4 ? '#b99dff' : '#ffdae7'
    ctx.globalAlpha = 0.14 + Math.random() * 0.57
    ctx.fillRect(x, y, r, r)
    if (i % 21 === 1) {
      ctx.fillRect(x - r * 2, y, r * 5, r)
      ctx.fillRect(x, y - r * 2, r, r * 5)
    }
  }
}
stars()
addEventListener('resize', stars)

const games = [...document.querySelectorAll('.games a')]
const button = document.querySelector('button')
let sound = true,
  audio
try {
  sound = localStorage.arcadeAudio !== 'off'
} catch {}
function label() {
  button.setAttribute('aria-pressed', sound)
  button.querySelector('span').textContent = sound ? 'Sound on' : 'Sound off'
}
label()
function beep(freq) {
  if (!sound || !window.AudioContext || !navigator.userActivation?.hasBeenActive) return
  audio ??= new AudioContext()
  const osc = audio.createOscillator(),
    gain = audio.createGain(),
    t = audio.currentTime
  osc.connect(gain).connect(audio.destination)
  osc.frequency.value = freq
  gain.gain.setValueAtTime(0.05, t)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.18)
  osc.start()
  osc.stop(t + 0.2)
}
button.onclick = () => {
  sound = !sound
  try {
    localStorage.arcadeAudio = sound ? 'on' : 'off'
  } catch {}
  label()
  beep(660)
}
games.forEach((a, i) => (a.onpointerenter = a.onfocus = () => beep(392 + i * 100)))
addEventListener('keydown', (e) => {
  if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return
  e.preventDefault()
  const i = games.indexOf(document.activeElement)
  const direction = e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1
  const vertical = e.key === 'ArrowUp' || e.key === 'ArrowDown'
  if (vertical && i >= 0) {
    // The last row can be shorter than the first. Move to the closest card in the next row.
    const rows = [...new Set(games.map((a) => a.offsetTop))]
    if (rows.length > 1) {
      const row = rows.indexOf(games[i].offsetTop)
      const y = rows[(row + direction + rows.length) % rows.length]
      const distance = (a) => Math.abs(a.offsetLeft - games[i].offsetLeft)
      const next = games.filter((a) => a.offsetTop === y).sort((a, b) => distance(a) - distance(b))
      next[0].focus()
      return
    }
  }
  const from = i < 0 && direction < 0 ? 0 : i
  games[(from + direction + games.length) % games.length].focus()
})
addEventListener('pageshow', () => {
  try {
    sound = localStorage.arcadeAudio !== 'off'
  } catch {}
  label()
})
