const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const { levels } = require('../games/fault-line/levels/index.js')
const { frontZ } = require('../games/fault-line/trestle.js')
const { viewpoint, framing } = require('../games/fault-line/camera.js')
const routes = [
  [14, 15, 52, 53, 150, 155],
  [0, 6],
  [7, 10],
  [0, 1, 13, 43],
  [0, 3, 5],
  [1, 6, 11, 16],
  [50, 51, 53, 55, 57, 0, 1, 3, 5, 7],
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
    async function press(selector) {
      if (selector.startsWith('[data-action=stage]') && !(await p.isVisible('#sequence')))
        await press('#stages')
      if (
        (selector.includes('action=view') || selector.includes('action=stress')) &&
        !(await p.isVisible('#views'))
      )
        await press('#viewMenu')
      const { x, y, width, height } = await p.locator(selector).boundingBox()
      if (touch) await p.touchscreen.tap(x + width / 2, y + height / 2)
      else await p.mouse.click(x + width / 2, y + height / 2)
      await next(0)
    }
    if (l.conditions) {
      await press('[data-action=view][data-value=structure]')
      await capture(i + '-frame')
      await press('#goals')
      await press('[data-action=overlay]')
      assert.equal(await p.getAttribute('[data-action=overlay]', 'aria-pressed'), 'true')
      await press('[data-action=overlay]')
      await press('#goals')
      await press('[data-action=stress]')
      assert.equal(await p.getAttribute('[data-action=stress]', 'aria-pressed'), 'true')
      await capture(i + '-stress')
      await press('[data-action=view][data-value=architecture]')
      assert.equal(await p.getAttribute('[data-action=stress]', 'aria-pressed'), 'false')
      await press('#goals')
      assert.equal(await p.locator('#conditions li').count(), l.conditions.length)
      await press('#goals')
    }
    if (process.env.CAPTURE && !touch) {
      const data = await p.evaluate(() =>
        document.querySelector('canvas').toDataURL('image/webp', 0.92),
      )
      fs.writeFileSync(
        'games/fault-line/levels/' + l.id + '.webp',
        Buffer.from(data.split(',')[1], 'base64'),
      )
    }
    const box = await p.locator('#scene').boundingBox()
    const frame = framing(l)
    const scale = viewpoint({ clientWidth: box.width, clientHeight: box.height }, frame).update(1)
    async function mark(id) {
      const b = l.members[id],
        d = b.kind === 'brace' ? 0.21 : 0
      const x = width / 2 + scale * (b.x + d * b.length * Math.cos(b.a)),
        y =
          box.y +
          box.height / 2 -
          scale *
            ((b.y + d * b.length * Math.sin(b.a) - frame.y) * Math.cos(0.21) -
              frontZ(b) * Math.sin(0.21))
      if (touch) await p.touchscreen.tap(x, y)
      else await p.mouse.click(x, y)
      await next(1)
    }
    for (const id of routes[i]) {
      if ((i === 5 && id === 11) || (i === 6 && id === 0)) {
        await press('[data-action=stage][data-value="1"]')
        if (i === 6) {
          await press('#timing')
          for (let j = 0; j < 2; j++)
            await press('[data-action=delay][data-value="0"][data-delta="-0.25"]')
          await press('#timed')
        }
      }
      await mark(id)
    }
    const cost = routes[i].reduce((v, id) => v + l.members[id].cost, 0)
    assert.equal(await p.textContent('#cost'), '$' + cost)
    assert.equal(await p.textContent('#best'), '—')
    assert.equal(await p.locator('#scene').count(), 1)
    await click('stress')
    await capture(i + '-s')
    await click('stress')
    await click('run')
    await next([305, 335, 297, 422, 210, 204, 217][i])
    await capture(i + '-c')
    await next(l.conditions ? 1100 : 450)
    assert.ok(
      (await p.textContent('#complete')).startsWith(
        cost <= l.expert ? '★★★ Expert' : '★★ On budget',
      ),
    )
    assert.equal(await p.textContent('#best'), '$' + cost)
    assert.equal(await p.isVisible('#complete'), true)
    console.log(l.name, width, await p.textContent('#progress'), '$' + cost)
    await capture(i + '-e')
    if (l.conditions && !touch) {
      // Inspect real canvas transforms on the same cached room and prop artwork
      // before, during and after a collapse. Detached skins must disappear.
      await p.evaluate(async (cuts) => {
        const { level } = await import('./campaign.js')
        const { experiment } = await import('./experiment.js')
        const { drawBuilding } = await import('./architecture.js')
        const game = experiment(level)
        cuts.forEach((id) => game.edits('mark', id))
        game.reset('sim')
        const ctx = document.createElement('canvas').getContext('2d')
        const paint = ctx.drawImage.bind(ctx)
        const draws = []
        ctx.drawImage = (img, ...args) => {
          draws.push(ctx.getTransform())
          paint(img, ...args)
        }
        const { world } = game.state
        for (const tick of [0, 200, 1440]) {
          while (world.tick < tick) game.advance()
          draws.length = 0
          drawBuilding(ctx, game.state, -1, 15)
          for (const b of world.bodies.filter(
            (b) => b.room || b.roof || b.prop || b.balcony || b.platform,
          )) {
            const painted = draws.some(
              (t) =>
                Math.hypot(
                  t.e - b.x,
                  t.f - b.y,
                  t.a - Math.cos(b.a - b.a0),
                  t.b - Math.sin(b.a - b.a0),
                ) < 0.0001,
            )
            if (painted === b.removed) throw Error('Misplaced skin ' + b.id + ' at tick ' + tick)
          }
        }
      }, routes[i])
    }

    await click('replay')
    await next(20)
    await click('plan')
    await click('clear')
    assert.equal(await p.textContent('#count'), '0')
    if (l.conditions) {
      // Over-demolish or remove the same members without any delay.
      const failures = [
        [[0, 3, 5, 7], /Conservatory/],
        [[1, 6, 11, 16], /Press damaged by impact/],
        [[0, 1, 5, 7], /boundary/],
      ]
      const [ids, cause] = failures[i - 4]
      if (l.sequential) await press('[data-action=stage][data-value="0"]')
      for (const id of ids) await mark(id)
      await click('run')
      await next(1450)
      assert.match(await p.textContent('#feedback'), cause)
      assert.equal(await p.getAttribute('body', 'data-outcome'), 'failed')
      assert.equal(await p.isVisible('#complete'), false)
      assert.equal(await p.textContent('#best'), '$' + cost)
      await press('#goals')
      assert.ok((await p.locator('#conditions .missed').count()) > 0)
      await capture(i + '-loss')
      await press('#goals')
      await click('plan')
    }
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
