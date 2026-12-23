const assert = require('node:assert/strict')
const { chromium } = require('playwright')
const { route } = require('./tension-route.js')
const base = process.env.ARCADE_URL || 'http://127.0.0.1:3000/'
const url = base + 'games/tension/'

async function mobile(browser, width, height) {
  const p = await browser.newPage({ viewport: { width, height }, isMobile: true, hasTouch: true })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  // Render at 24 Hz, with several 120 Hz steps between frames. All input
  // goes through the browser's normal touch and pointer event dispatch.
  await p.addInitScript(() => {
    let frame,
      time = 0
    window.requestAnimationFrame = (fn) => {
      frame = fn
    }
    window.advance = (n) => {
      if (!time) frame(0)
      while (n > 0) {
        const h = Math.min(5, n)
        time += h
        n -= h
        frame((time * 1000) / 120)
      }
    }
  })
  await p.goto(url + '?seed=1')
  const advance = (n) => p.evaluate((n) => window.advance(n), n)
  const screen = () => p.getAttribute('body', 'data-screen')
  const tap = () => p.touchscreen.tap(width * 0.5, height * 0.65)
  await advance(30)
  await p.tap('#start')
  assert.equal(await screen(), 'hud')
  assert.equal(await p.getAttribute('body', 'data-anchor'), '0')
  await advance(35)
  await p.tap('#pause')
  assert.equal(await screen(), 'paused')
  await advance(120)
  await p.tap('#resume')
  assert.equal(await screen(), 'hud')
  for (const [i, n] of route.entries()) {
    await advance(i === 0 ? n - 35 : n)
    if (i === route.length - 1) break
    await tap()
    assert.equal(await p.getAttribute('body', 'data-anchor'), String((i + 1) % 2))
  }
  await advance(80)
  assert.equal(await screen(), 'over')
  assert.equal(await p.textContent('#height'), '425 m')
  assert.equal(await p.textContent('#final'), '443')
  assert.equal(await p.textContent('#high'), '443')
  await p.tap('#retry')
  assert.equal(await screen(), 'hud')
  assert.equal(await p.textContent('#score'), '0')
  await p.tap('#pause')
  await p.tap('#restart')
  assert.equal(await screen(), 'hud')
  // Branch early on the second run. The line catches a blade while the
  // endpoints are still clear, leaving the higher first score intact.
  for (const n of [...route.slice(0, 21), 52, 57, 68, 68]) {
    await advance(n)
    await tap()
  }
  await advance(150)
  assert.equal(await screen(), 'over')
  assert.equal(await p.textContent('#cause'), 'Tether severed')
  assert.equal(await p.textContent('#final'), '275')
  await p.reload()
  assert.equal(await p.textContent('#record strong'), '443')
  assert.deepEqual(errors, [])
  await p.close()
  console.log(
    'TENSION ' +
      width +
      '×' +
      height +
      ' · 425 m, 39 transfers, pause, death, retry and record passed',
  )
}

async function desktop(browser) {
  const p = await browser.newPage()
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  await p.goto(base)
  await p.click('.tension')
  await p.waitForURL(url)
  await p.click('#fullButton')
  await p.waitForFunction(() => !!document.fullscreenElement)
  await p.click('#fullButton')
  await p.waitForFunction(() => !document.fullscreenElement)
  await p.click('#sound')
  assert.equal(await p.getAttribute('#sound', 'aria-label'), 'Enable sound')
  await p.keyboard.press('Space')
  await p.waitForSelector('#hud')
  await p.waitForTimeout(650)
  await p.mouse.click(300, 400)
  assert.equal(await p.getAttribute('body', 'data-anchor'), '1')
  await p.keyboard.press('p')
  await p.waitForSelector('#resume')
  await p.keyboard.press('Escape')
  await p.waitForSelector('#pause')
  assert.deepEqual(errors, [])
  await p.close()
  console.log('TENSION · landing link, sound, fullscreen, keyboard and mouse passed')
}

async function run() {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM })
  try {
    for (const [w, h] of [
      [360, 740],
      [390, 844],
    ])
      await mobile(browser, w, h)
    await desktop(browser)
  } finally {
    await browser.close()
  }
}
run().catch((e) => {
  if (process.env.GITHUB_ACTIONS) {
    const detail = String(e.stack).replaceAll('%', '%25').replaceAll('\n', '%0A')
    console.error('::error title=TENSION replay failed::' + detail)
  }
  console.error(e)
  process.exitCode = 1
})
