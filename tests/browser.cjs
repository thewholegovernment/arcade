// Optional Playwright integration check. Use Chromium's actual touch pipeline,
// controlling only the display clock so the same inputs can run on slow CI.
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const { solutions } = require('./solutions.js')
const base = process.env.ARCADE_URL || 'http://127.0.0.1:3000/'
async function mobile(browser, width, height) {
  const page = await browser.newPage({
    viewport: { width, height },
    isMobile: true,
    hasTouch: true,
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(() => {
    let next,
      time = 0
    window.requestAnimationFrame = (f) => {
      next = f
    }
    window.advance = (steps) => {
      while (steps > 0) {
        const frame = Math.min(steps, 6)
        steps -= frame
        time += frame
        next((time * 1000) / 120)
      }
    }
  })
  await page.goto(base + 'zeno/')
  const cdp = await page.context().newCDPSession(page)
  const bounds = await page.locator('#stage').boundingBox()
  assert.ok(bounds.y >= -1 && bounds.x >= -1 && bounds.y + bounds.height <= height + 1)
  const touch = (type, x, y) =>
    cdp.send('Input.dispatchTouchEvent', {
      type: 'touch' + type,
      touchPoints:
        type === 'End'
          ? []
          : [
              {
                x: bounds.x + (x * bounds.width) / 360,
                y: bounds.y + (y * bounds.height) / 640,
                id: 1,
              },
            ],
    })
  const click = async (s) => {
    await page.locator(s).tap({ timeout: 10000 })
    if (s !== '#retry') await page.locator(s).waitFor({ state: 'hidden', timeout: 5000 })
  }
  const mode = () => page.getAttribute('body', 'data-mode')
  const frames = (n) => page.evaluate((n) => window.advance(n), n)
  await frames(1)
  await touch('Start', 180, 292)
  await frames(42)
  await touch('Move', 246, 292)
  await frames(30)
  await touch('End')
  await click('#start')
  await click('#pause')
  assert.equal(await mode(), 'menu')
  await click('#menu .choose')
  await click('#chambers button:last-child')
  assert.match(await page.innerText('#number'), /15/)
  await click('#retry')
  assert.equal(await mode(), 'ready')
  await click('#pause')
  await click('#menu .choose')
  await click('#chambers button:first-child')
  await touch('Start', 40, 580)
  await touch('End')
  await frames(250)
  assert.equal(await mode(), 'lost')
  await click('#retry')
  for (const [i, solution] of solutions.entries()) {
    assert.equal(await mode(), 'ready')
    let t = 0
    if (solution[0][0] > 0) {
      await touch('Start', 40, 580)
      await touch('End')
    }
    for (const [j, [start, end, x, y]] of solution.entries()) {
      await frames(Math.round(start * 120) - t)
      const move = solution[j - 1]?.[1] === start
      await touch(move ? 'Move' : 'Start', x, y)
      t = Math.round(end * 120)
      await frames(t - Math.round(start * 120))
      if (solution[j + 1]?.[0] !== end) await touch('End')
    }
    for (let n = 0; n < 23 && (await mode()) === 'play'; n++) await frames(30)
    assert.equal(await mode(), 'won', 'Chamber ' + (i + 1))
    await frames(200)
  }
  assert.equal(await mode(), 'end')
  await page.reload()
  await click('#home .choose')
  assert.equal(await page.locator('.solved').count(), 15)
  assert.deepEqual(errors, [])
  console.log(
    width + '×' + height + ': 15 touch wins, progress restored, pause, picker and retry passed',
  )
  await page.close()
}
async function main() {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM })
  try {
    for (const [w, h] of [
      [390, 844],
      [360, 740],
    ])
      await mobile(b, w, h)
    const p = await b.newPage()
    await p.goto(base)
    assert.equal(
      await p.locator('.orbit').getAttribute('href'),
      'https://thewholegovernment.github.io/orbit-game/',
    )
    await p.keyboard.press('ArrowRight')
    await p.keyboard.press('Enter')
    await p.waitForURL(base + 'zeno/')
    await p.click('#mute')
    await p.click('#fullscreen')
    await p.waitForFunction(() => document.fullscreenElement)
    await p.click('#fullscreen')
    await p.click('#start')
    const rect = await p.locator('#stage').boundingBox()
    await p.mouse.move(rect.x + 0.53 * rect.width, rect.y + 0.29 * rect.height)
    await p.mouse.down()
    await p.waitForSelector('body[data-mode="won"]', { timeout: 15000 })
    await p.mouse.up()
    console.log('Keyboard navigation, fullscreen and real-time mouse solution passed')
  } finally {
    await b.close()
  }
}
main().catch((e) => {
  if (process.env.GITHUB_ACTIONS) {
    const detail = String(e.stack).replaceAll('%', '%25').replaceAll('\n', '%0A')
    console.error('::error title=Browser replay failed::' + detail)
  }
  console.error(e)
  process.exitCode = 1
})
