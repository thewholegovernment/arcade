const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const base = process.env.ARCADE_URL || 'http://127.0.0.1:3000/'
const { create, step, depth } = require('../games/flux/physics.js')

async function touchRun(browser, width, height) {
  const p = await browser.newPage({ viewport: { width, height }, isMobile: true, hasTouch: true })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  // Drive the display at 24 fps, with browser input going through Chromium.
  // The reference run below uses only the simulation's 120 Hz clock.
  await p.addInitScript(() => {
    let frame,
      tick = 0
    window.requestAnimationFrame = (fn) => {
      frame = fn
    }
    window.forward = (count) => {
      if (tick === 0) frame(0)
      do {
        const n = Math.min(5, count)
        count -= n
        tick += n
        frame((tick * 1000) / 120)
      } while (count > 0)
    }
  })
  await p.goto(base + 'games/flux/?seed=1')
  const session = await p.context().newCDPSession(p)
  const advance = (steps) => p.evaluate((n) => window.forward(n), steps)
  const press = (down) =>
    session.send('Input.dispatchTouchEvent', {
      type: down ? 'touchStart' : 'touchEnd',
      touchPoints: down ? [{ x: width * 0.5, y: height * 0.74 }] : [],
    })
  const screen = () => p.getAttribute('body', 'data-screen')
  await advance(10)
  await press(true)
  await advance(40)
  assert.equal(await p.getAttribute('body', 'data-state'), 'solid')
  await press(false)
  await advance(36)
  assert.equal(await p.getAttribute('body', 'data-state'), 'liquid')
  await p.tap('#start')
  assert.equal(await screen(), 'hud')

  const g = create(1)
  async function check(t, down) {
    const n = Math.round(t * 120) - g.ticks
    for (let i = 0; i < n; i++) step(g, down)
    await advance(n)
    assert.equal(Number(await p.textContent('#depth')), depth(g))
  }
  await check(0.25, false)
  await press(true)
  await check(2, true)
  await press(false)
  await check(4.2, false)
  await press(true)
  await check(5.5, true)
  assert.ok(g.shattered && g.bounces)
  await press(false)
  await p.tap('#pause')
  assert.equal(await screen(), 'paused')
  await advance(90)
  await p.tap('#resume')
  await check(6, false)

  await p.tap('#pause')
  await p.tap('#restart')
  assert.equal(await p.textContent('#depth'), '0')
  const flow = create(1)
  for (let i = 0; i < 120 * 30 && !flow.dead; i++) step(flow, false)
  assert.equal(flow.dead, 'Mass depleted')
  await advance(flow.ticks + 90)
  assert.equal(await screen(), 'over')
  assert.equal(Number(await p.textContent('#final')), depth(flow))
  assert.equal(Number(await p.textContent('#results b')), flow.score)
  await p.tap('#retry')
  await advance(5)
  assert.equal(await screen(), 'hud')
  assert.equal(await p.textContent('#depth'), '0')
  await p.reload()
  assert.equal(await p.textContent('#record span'), 'Best  ' + depth(flow) + ' m')
  assert.deepEqual(errors, [])
  console.log(
    'FLUX ' +
      width +
      '×' +
      height +
      ' · phase changes, glass, pause, death, retry and progress passed',
  )
  await p.close()
}
async function desktop(browser) {
  const p = await browser.newPage()
  await p.goto(base)
  await p.click('.flux')
  await p.waitForURL(base + 'games/flux/')
  await p.click('#sound')
  assert.equal(await p.getAttribute('#sound', 'aria-label'), 'Unmute')
  await p.click('#fullscreen')
  await p.waitForFunction(() => document.fullscreenElement)
  await p.click('#fullscreen')
  await p.keyboard.down('Space')
  await p.waitForSelector('body[data-state="solid"]')
  await p.keyboard.up('Space')
  await p.waitForSelector('body[data-state="liquid"]')
  await p.click('#start')
  await p.mouse.move(644, 408)
  await p.mouse.down()
  await p.waitForFunction(() => Number(document.querySelector('#depth').textContent) > 46)
  await p.mouse.up()
  await p.waitForFunction(() => Number(document.querySelector('#depth').textContent) > 58)
  await p.keyboard.down('Space')
  await p.waitForFunction(() => Number(document.querySelector('#depth').textContent) > 90)
  await p.keyboard.up('Space')
  await p.keyboard.press('p')
  await p.locator('#tools a').click()
  await p.waitForURL(base)
  console.log('FLUX · desktop entry, sound, fullscreen, mouse, spacebar and return passed')
}
async function main() {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM })
  try {
    await touchRun(browser, 360, 740)
    await touchRun(browser, 390, 844)
    await desktop(browser)
  } finally {
    await browser.close()
  }
}
main().catch((error) => {
  if (process.env.GITHUB_ACTIONS)
    console.error(
      '::error title=FLUX replay failed::' +
        error.stack.replaceAll('%', '%25').replaceAll('\n', '%0A'),
    )
  console.error(error)
  process.exitCode = 1
})
