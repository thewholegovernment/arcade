// Reuse the arcade's existing effects bank. Late runs replay a quiet
// movement accent from recorded turns, with a shared rate limit.
import { sound, airspeed } from './effects.js'
export { unlock, toggle, muted } from './effects.js'

let last = -1,
  lastTurn = -1,
  air = -1
export function silence() {
  airspeed(0)
  last = lastTurn = air = -1
}
export function turn(held) {
  const t = performance.now()
  if (lastTurn < 0 || t - lastTurn > 98) sound(held ? 'machine' : 'splash')
  lastTurn = t
}
const sample = {}
export function follow(g, previous) {
  if (g.dead) {
    silence()
    sound('end')
    return
  }
  const n = g.copies.length
  if (g.tick - air > 6 || air === -1) {
    airspeed(145 + 85 * Math.abs(g.p.w) + 245 * (1 - Math.exp(-n / 7)))
    air = g.tick
  }
  if (n !== previous.count) sound('lock')
  if (g.bonus !== previous.bonus) sound('merge')
  if (g.near !== previous.near) sound('flow')
  if (n && g.tick - last > 48) {
    for (const echo of g.copies) {
      if (echo.live > g.tick) continue
      const now = g.tape.read(g.tick - echo.delay, sample).w
      const then = g.tape.read(previous.tick - echo.delay, sample).w
      if (now > 0 !== then > 0) {
        sound('machine')
        last = g.tick
        break
      }
    }
  }
}
