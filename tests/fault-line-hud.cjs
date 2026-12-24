const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const { levels } = require('../games/fault-line/levels/index.js')
const { framing, viewpoint } = require('../games/fault-line/camera.js')
const { frontZ } = require('../games/fault-line/trestle.js')
const sizes = [
  [360, 600],
  [360, 720],
  [390, 700],
  [412, 800],
  [568, 320],
  [667, 375],
  [844, 390],
  [1366, 768],
]
async function measure(p) {
  return p.evaluate(() => {
    const box = (n) => n.getBoundingClientRect()
    const scene = box(document.querySelector('canvas'))
    const controls = [
      ...document.querySelectorAll('#hud :is(button,a,h1,#ledger,#outcome)'),
    ].filter((n) => box(n).width)
    const issues = []
    for (const [i, n] of controls.entries()) {
      const r = box(n),
        label = n.id || n.dataset.action || n.tagName
      if (n.matches('button,a') && (r.width < 35 || r.height < 35))
        issues.push(label + ' too small')
      if (
        r.right > innerWidth + 0.5 ||
        r.left < -0.5 ||
        r.bottom > innerHeight + 0.5 ||
        r.top < -0.5
      )
        issues.push(label + ' overflow')
      if (r.bottom > scene.top + 0.5 && r.top < scene.bottom - 0.5)
        issues.push(label + ' overlaps canvas')
      for (const a of controls.slice(0, i)) {
        const t = box(a)
        if (
          Math.min(t.right, r.right) - Math.max(t.left, r.left) > 0.5 &&
          Math.min(t.bottom, r.bottom) - Math.max(t.top, r.top) > 0.5
        )
          issues.push(label + ' overlaps ' + a.outerHTML.slice(0, 30))
      }
    }
    return {
      issues,
      top: scene.top,
      bottom: innerHeight - scene.bottom,
      width: scene.width,
      height: scene.height,
      usable: visualViewport.height,
    }
  })
}
async function run() {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM })
  try {
    for (const [i, l] of levels.entries()) {
      const p = await browser.newPage({ isMobile: true, hasTouch: true })
      await p.goto(
        (process.env.ARCADE_URL || 'http://127.0.0.1:3000/') + 'games/fault-line/?level=' + l.id,
      )
      await p.waitForFunction(() => document.querySelector('#budget').textContent.includes('$'))
      await p.locator('#intro').click()
      for (const [width, height] of sizes) {
        await p.setViewportSize({ width, height })
        await p.waitForTimeout(140)
        const m = await measure(p)
        const frame = framing(l)
        const view = viewpoint({ clientWidth: m.width, clientHeight: m.height }, frame)
        const scale = view.update(1)
        for (const b of l.members.filter((b) => !b.locked)) {
          const reachable = [0, 0.2, -0.2, 0.33, -0.33, 0.42, -0.42].some((k) => {
            const x = m.width / 2 + scale * (b.x + k * b.length * Math.cos(b.a))
            const y =
              m.height / 2 -
              scale *
                ((b.y + k * b.length * Math.sin(b.a) - frame.y) * Math.cos(0.21) -
                  frontZ(b) * Math.sin(0.21))
            return (
              x > 0 &&
              x < m.width &&
              y > 0 &&
              y < m.height &&
              view.pick(l.members, x, y, true) === b.id
            )
          })
          if (!reachable) m.issues.push('pick ' + b.id)
        }
        if (m.height / m.usable < 0.85 || m.top > 44 || m.bottom > 52) m.issues.push('size')
        for (const f of l.foundations) {
          assert.ok((Math.abs(f.x) + f.width / 2) * scale < m.width / 2)
          assert.ok(
            (Math.abs(f.y - frame.y) + f.height / 2) * scale * Math.cos(0.21) < m.height / 2,
          )
        }
        for (const n of l.nodes) {
          assert.ok(Math.abs(n.x) * scale < m.width / 2)
          assert.ok(
            (Math.abs(n.y - frame.y) * Math.cos(0.21) + 1.8 * Math.sin(0.21)) * scale <
              m.height / 2,
          )
        }
        assert.deepEqual(m.issues, [], l.name + ' ' + width + ' ' + m.issues.join(', '))
        if (i === 4) console.log(width, height, m.top, m.bottom, m.height)
        await p.evaluate(
          (cost) => (document.querySelector('#cost').textContent = '$' + cost),
          l.members.reduce((s, b) => s + b.cost, 0),
        )
        const high = await measure(p)
        assert.deepEqual(high, m)
        await p.evaluate(() => (document.querySelector('#cost').textContent = '$0'))
        await p.tap('[data-action=run]')
        await p.tap('[data-action=pause]')
        const sim = await measure(p)
        assert.deepEqual(sim, m)
        await p.tap('#hideHUD')
        assert.ok(await p.isHidden('#hud'))
        await p.tap('#restore')
        await p.tap('[data-action=plan]')
      }
      console.log(l.name, 'passed', sizes.length, 'viewports')
      await p.close()
    }
  } finally {
    await browser.close()
  }
}
run().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
