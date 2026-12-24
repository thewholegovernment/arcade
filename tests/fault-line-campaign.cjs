const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const { levels } = require('../games/fault-line/levels/index.js')
const { frontZ } = require('../games/fault-line/trestle.js')
const { viewpoint } = require('../games/fault-line/camera.js')
const routes = [
  [14, 15, 52, 53, 150, 155],
  [0, 6],
  [7, 10],
  [0, 1, 13, 43],
]
const url = (process.env.ARCADE_URL || 'http://127.0.0.1:3000/') + 'games/fault-line/'
async function play(browser, width, height, touch) {
  const p = await browser.newPage({ viewport: { width, height }, hasTouch: touch, isMobile: touch })
  const errors = []
  p.on('pageerror', (e) => {
    console.log(e.message)
    errors.push(e.message)
  })
  await p.addInitScript(() => {
    let t = 0,
      frame
    window.requestAnimationFrame = (f) => (frame = f)
    performance.now = () => t
    window.advance = (n) => {
      do {
        const d = Math.min(n, 17)
        t += (d * 1000) / 120
        frame(t)
        n -= d
      } while (n > 0)
    }
  })
  const next = (n) => p.evaluate((n) => window.advance(n), n)
  const click = async (name) => {
    await p.locator('[data-action=' + name + ']').evaluate((b) => b.click())
    await next(0)
  }
  const capture = async (name) => {
    if (!process.env.CAPTURE) return
    await p.screenshot({ fullPage: name === 'sites', path: '/tmp/' + width + '-' + name + '.png' })
  }
  await p.goto(url + '?levels')
  for (const [i, l] of levels.entries()) {
    await p
      .locator('.site')
      .nth(i)
      .evaluate((a) => a.click())
    await p.waitForFunction(
      () => document.querySelector('#budget')?.textContent.includes('$'),
      null,
      { polling: 100, timeout: 5000 },
    )
    await p.waitForTimeout(150)
    await next(1)
    await capture(i)
    if (process.env.CAPTURE && !touch) {
      const data = await p.evaluate(() =>
        document.querySelector('canvas').toDataURL('image/webp', 0.92),
      )
      fs.writeFileSync(
        'games/fault-line/levels/' + l.id + '.webp',
        Buffer.from(data.split(',')[1], 'base64'),
      )
    }
    const scale = viewpoint({ clientWidth: width, clientHeight: height }, l.camera).update(1)
    for (const id of routes[i]) {
      const b = l.members[id],
        d = b.kind === 'brace' ? 0.21 : 0
      const x = width / 2 + scale * (b.x + d * b.length * Math.cos(b.a)),
        y =
          height / 2 -
          scale *
            ((b.y + d * b.length * Math.sin(b.a) - l.camera.y) * Math.cos(0.21) -
              frontZ(b) * Math.sin(0.21))
      if (touch) await p.touchscreen.tap(x, y)
      else await p.mouse.click(x, y)
      await next(1)
    }
    const cost = routes[i].reduce((v, id) => v + l.members[id].cost, 0)
    assert.equal(await p.textContent('#cost'), '$' + cost)
    assert.equal(await p.textContent('#best'), '—')
    assert.equal(await p.locator('#scene').count(), 1)
    await click('stress')
    await capture(i + '-s')
    await click('stress')
    await click('run')
    await next([305, 335, 297, 422][i])
    await capture(i + '-c')
    await next(450)
    assert.equal(await p.textContent('#best'), '$' + cost)
    assert.equal(await p.isVisible('#complete'), true)
    console.log(l.name, width, await p.textContent('#progress'), '$' + cost)
    await capture(i + '-e')
    await click('replay')
    await next(20)
    await click('plan')
    await click('clear')
    assert.equal(await p.textContent('#count'), '0')
    await p.locator('#levels').evaluate((a) => a.click())
    await p.waitForSelector('.site', { state: 'attached' })
  }
  await capture('sites')
  assert.equal(await p.locator('.site .done').count(), levels.length)
  for (const [selector, i] of [
    ['.site', 0],
    ['#next', 1],
    ['#previous', 0],
    ['#restart', 0],
  ]) {
    await p
      .locator(selector)
      .first()
      .evaluate((a) => a.click())
    await p.waitForFunction(
      (id) =>
        location.search.includes(id) &&
        document.querySelector('#budget')?.textContent.includes('$'),
      levels[i].id,
      { polling: 100 },
    )
    assert.equal(await p.textContent('h1'), levels[i].name)
    assert.equal(await p.textContent('#count'), '0')
    assert.equal(await p.locator('#scene').count(), 1)
    assert.equal(
      await p.textContent('#best'),
      '$' + routes[i].reduce((v, id) => v + levels[i].members[id].cost, 0),
    )
  }
  assert.deepEqual(errors, [])
  await p.close()
}
async function run() {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM })
  try {
    await play(b, 1366, 768, false)
    await play(b, 844, 390, true)
  } finally {
    await b.close()
  }
}
module.exports = play
if (require.main === module)
  run().catch((e) => {
    console.error(e)
    process.exitCode = 1
  })
