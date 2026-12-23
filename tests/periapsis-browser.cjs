const assert = require('node:assert/strict')
const { chromium } = require('playwright')
const { route } = require('./periapsis-route.js')
const base = process.env.ARCADE_URL || 'http://127.0.0.1:3000/'
const url = base + 'games/periapsis/'

async function mobile(browser, width, height, stride) {
  const p = await browser.newPage({ viewport: { width, height }, isMobile: true, hasTouch: true })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  // The clock also advances between animation frames. Touch events there
  // must only affect subsequent simulation ticks, even at 20 fps.
  await p.addInitScript((stride) => {
    let frame,
      ticks = 0
    window.requestAnimationFrame = (fn) => {
      frame = fn
    }
    performance.now = () => (ticks * 1000) / 120
    window.advance = (n) => {
      if (!ticks) frame(0)
      for (let j = 0; j < n; j++) {
        if (++ticks % stride === 0) frame(performance.now())
      }
    }
  }, stride)
  const c = await p.context().newCDPSession(p)
  const touch = (pressed) =>
    c.send('Input.dispatchTouchEvent', {
      type: pressed ? 'touchStart' : 'touchEnd',
      touchPoints: pressed ? [{ x: width * 0.5, y: height * 0.75 }] : [],
    })
  const advance = (n) => p.evaluate((n) => window.advance(n), n)
  const screen = () => p.getAttribute('body', 'data-screen')
  await p.goto(url + '?seed=1')
  await advance(31)
  for (const [i, n] of route.flat().entries()) {
    await touch(i % 2 === 0)
    assert.equal(await screen(), 'hud')
    await advance(n)
    if (i === 1) {
      await p.tap('#pause')
      assert.equal(await screen(), 'paused')
      const score = await p.textContent('#score')
      await advance(100)
      assert.equal(await p.textContent('#score'), score)
      await p.tap('#resume')
    }
  }
  await advance(100)
  assert.equal(await screen(), 'over')
  assert.equal(await p.textContent('#height'), '614 m')
  assert.equal(await p.textContent('#final'), '674')
  assert.equal(await p.textContent('#high'), '674')
  await p.tap('#retry')
  assert.equal(await screen(), 'hud')
  assert.equal(await p.textContent('#score'), '0')
  await advance(84)
  await p.tap('#pause')
  await p.tap('#restart')
  await advance(615)
  assert.equal(await screen(), 'over')
  assert.equal(await p.textContent('#final'), '76')
  assert.equal(await p.textContent('#high'), '674')
  await p.reload()
  assert.equal(await p.textContent('#record strong'), '674')
  assert.deepEqual(errors, [])
  await p.close()
  console.log(
    'PERIAPSIS ' +
      width +
      '×' +
      height +
      ' at ' +
      120 / stride +
      ' fps · 614 m, 30 motes, pause, retry, restart and high score passed',
  )
}
async function desktop(browser) {
  const p = await browser.newPage()
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  await p.goto(base)
  await p.click('.periapsis')
  await p.waitForURL(url)
  await p.click('#fullButton')
  await p.waitForFunction(() => !!document.fullscreenElement)
  await p.click('#fullButton')
  await p.waitForFunction(() => !document.fullscreenElement)
  await p.click('#sound')
  assert.equal(await p.getAttribute('#sound', 'aria-label'), 'Enable sound')
  await p.keyboard.down('Space')
  await p.waitForSelector('#hud')
  await p.waitForTimeout(425)
  await p.keyboard.up('Space')
  await p.waitForTimeout(480)
  await p.mouse.move(510, 450)
  await p.mouse.down()
  await p.waitForTimeout(420)
  await p.mouse.up()
  await p.keyboard.press('p')
  await p.waitForSelector('#resume')
  assert.ok(Number(await p.textContent('#score')) > 5)
  await p.keyboard.press('Escape')
  await p.waitForSelector('#pause')
  await p.goto(url + '?sandbox&mode=b')
  assert.equal(await p.textContent('#instructions p'), 'Release to curve left')
  await p.mouse.click(410, 300)
  assert.equal(await p.textContent('#best'), 'Sandbox B')
  await p.keyboard.press('p')
  await p.click('#paused .home')
  await p.click('nav a')
  await p.waitForURL(base)
  assert.deepEqual(errors, [])
  await p.close()
  console.log(
    'PERIAPSIS · arcade link, sound, fullscreen, keyboard, mouse, sandbox and return passed',
  )
}
async function run() {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM })
  try {
    await mobile(browser, 360, 740, 6)
    await mobile(browser, 390, 844, 2)
    await desktop(browser)
  } finally {
    await browser.close()
  }
}
run().catch((e) => {
  if (process.env.GITHUB_ACTIONS) {
    const detail = String(e.stack).replaceAll('%', '%25').replaceAll('\n', '%0A')
    console.error('::error title=PERIAPSIS replay failed::' + detail)
  }
  console.error(e)
  process.exitCode = 1
})
