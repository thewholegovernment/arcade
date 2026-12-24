const assert = require('node:assert/strict')
const { chromium } = require('playwright')
const { level } = require('../games/fault-line/bridge.js')
const { viewpoint, framing } = require('../games/fault-line/camera.js')
const { frontZ } = require('../games/fault-line/trestle.js')
const base = process.env.ARCADE_URL || 'http://127.0.0.1:3000/'
const url = base + 'games/fault-line/'
const route = [14, 15, 52, 53, 150, 155]

async function mobile(browser, width, height) {
  const p = await browser.newPage({ viewport: { width, height }, isMobile: true, hasTouch: true })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  await p.addInitScript(() => {
    let t = 0,
      frame
    window.requestAnimationFrame = (callback) => {
      frame = callback
    }
    performance.now = () => t
    window.advance = (n) => {
      do {
        const delta = Math.min(15, n)
        t += (delta * 1000) / 120
        frame(t)
        n -= delta
      } while (n > 0)
    }
  })
  await p.goto(url + '?render=cpu')
  await p.waitForFunction(
    () => document.querySelector('#budget').textContent.includes('1250'),
    null,
    { polling: 100 },
  )
  const next = (n) => p.evaluate((n) => window.advance(n), n)
  const button = (name) => '[data-action="' + name + '"]'
  const tap = async (name) => {
    await p.tap(button(name))
    await next(0)
  }
  const value = (selector) => p.textContent('#' + selector)
  const box = await p.locator('#scene').boundingBox()
  const frame = framing(level)
  const scale = viewpoint({ clientWidth: box.width, clientHeight: box.height }, frame).update(1)
  const mark = async (id) => {
    const b = level.members[id]
    await p.touchscreen.tap(
      width / 2 + b.x * scale,
      box.y +
        box.height / 2 -
        scale * ((b.y - frame.y) * Math.cos(0.21) - frontZ(b) * Math.sin(0.21)),
    )
    await next(0)
  }
  await next(1)
  // Pinch and drag must never select a member on release.
  const client = await p.context().newCDPSession(p)
  const touch = (type, ...xs) =>
    client.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: xs.map((x, id) => ({ id, x: width / 2 + x, y: height / 2 })),
    })
  await touch('touchStart', -22, 22)
  await touch('touchMove', -68, 68)
  await touch('touchEnd')
  await next(70)
  await touch('touchStart', -15)
  await touch('touchMove', 65)
  await touch('touchEnd')
  await next(70)
  assert.equal(await value('count'), '0')
  await tap('home')
  await next(108)
  for (const id of route) await mark(id)
  assert.equal(await value('cost'), '$1210')
  assert.equal(await value('count'), '6')
  await tap('undo')
  assert.equal(await value('count'), '5')
  await tap('redo')
  assert.equal(await value('count'), '6')
  await tap('stress')
  assert.ok(await p.isVisible('#legend'))
  await tap('run')
  await next(234)
  await tap('pause')
  const before = await value('progress')
  await next(180)
  assert.equal(await value('progress'), before)
  await tap('step')
  const speed = async (rate) => {
    await p.tap('#rate')
    await p.tap('[data-action=speed][data-value="' + rate + '"]')
  }
  for (const rate of ['2', '.5', '.25', '.1']) await speed(rate)
  await tap('pause')
  await next(400)
  const slow = Number.parseInt(await value('progress'))
  assert.ok(slow > 10 && slow < 60)
  await speed('1')
  await next(200)
  const final = await value('progress')
  assert.equal(final, '67%')
  assert.ok(await p.isVisible('#complete'))
  assert.equal(await value('best'), '$1210')
  await tap('replay')
  assert.equal(await value('progress'), '0%')
  await speed('2')
  await next(238)
  assert.equal(await value('progress'), final)
  await tap('plan')
  assert.equal(await value('cost'), '$1210')
  await tap('clear')
  assert.equal(await value('cost'), '$0')
  await tap('undo')
  assert.equal(await value('cost'), '$1210')
  await p.reload()
  await p.waitForFunction(() => document.querySelector('#best').textContent === '$1210', null, {
    polling: 100,
  })
  assert.equal(await value('count'), '0')
  assert.deepEqual(errors, [])
  await p.close()
  console.log(
    'FAULT LINE',
    width + '×' + height,
    '· pinch, cuts, pause, step, slow motion, 67% collapse, replay and best cost passed',
  )
}

async function desktop(browser) {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  await p.goto(base)
  await p.click('a.fault-line')
  await p.waitForURL(url)
  await p.waitForFunction(() => document.querySelector('#budget').textContent.includes('1250'))
  await p.click('#fullscreen')
  await p.waitForFunction(() => !!document.fullscreenElement)
  await p.click('#fullscreen')
  await p.waitForFunction(() => !document.fullscreenElement)
  await p.click('#settings')
  for (const channel of ['fx', 'ambient']) {
    const button = '[data-action=' + channel + ']'
    await p.click(button)
    assert.equal(await p.getAttribute(button, 'aria-pressed'), 'false')
  }
  await p.click('#settings')
  await p.mouse.move(567, 463)
  await p.waitForSelector('#inspector')
  await p.mouse.click(567, 463)
  assert.equal(await p.textContent('#count'), '1')
  await p.mouse.wheel(0, -430)
  await p.keyboard.press('s')
  await p.keyboard.press('Space')
  await p.waitForSelector('#transport')
  await p.keyboard.press('Space')
  assert.ok(await p.isEnabled('[data-action=step]'))
  await p.keyboard.press('Escape')
  await p.waitForSelector('#edit')
  assert.equal(await p.textContent('#count'), '1')
  await p.click('#settings')
  await p.click('a[title="Back to Arcade"]')
  await p.waitForURL(base)
  assert.deepEqual(errors, [])
  await p.close()
  console.log(
    'FAULT LINE · arcade link, fullscreen, separate audio controls, mouse, shortcuts and reset passed',
  )
}
async function run() {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM })
  try {
    await mobile(b, 844, 390)
    await mobile(b, 390, 844)
    await desktop(b)
    const campaign = require('./fault-line-campaign.cjs')
    await campaign(b, 1366, 768, false)
    await campaign(b, 844, 390, true)
  } finally {
    await b.close()
  }
}
run().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
