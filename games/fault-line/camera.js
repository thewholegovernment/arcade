import * as T from './vendor/three.module.js'
import { frontZ } from './trestle.js'

const elevation = 0.21,
  sin = Math.sin(elevation),
  cos = Math.cos(elevation)
const clamp = (x, a, b) => Math.min(b, Math.max(a, x))
// Physical extents plus clearance for decorative rooflines and end hardware.
// The canvas already excludes the HUD and device safe areas.
export function framing(level) {
  const { nodes, foundations, camera } = level
  const edge = Math.max(
    ...nodes.map((n) => Math.abs(n.x)),
    ...foundations.map((f) => Math.abs(f.x) + f.width / 2),
  )
  const bottom = Math.min(...foundations.map((f) => f.y - f.height / 2))
  const top =
    Math.max(...nodes.map((n) => n.y)) +
    ({ farm: 8.5, autumn: 2.3, manor: 1, city: 1.5 }[level.environment] ?? 0.8)
  const halfWidth = Math.max(edge + 0.9, level.environment === 'farm' ? 7 : 0)
  return { ...camera, y: (top + bottom) / 2, width: 2 * halfWidth, height: top - bottom + 1 }
}

export function viewpoint(
  canvas,
  { y: center = 12, width = 96, height = 30.8, cutaway = false } = {},
) {
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 600)
  let w,
    h,
    base,
    scale,
    x = 0,
    y = center,
    zoom = 1,
    tx = x,
    ty = y,
    tz = 1
  function resize() {
    w = canvas.clientWidth
    h = canvas.clientHeight
    base = Math.min((w - 14) / width, (h - 16) / height)
    scale = base * zoom
  }
  resize()
  function limit() {
    tz = clamp(tz, 1, 8)
    const across = Math.max(0, width / 2 + 1 - w / (2 * base * tz))
    tx = clamp(tx, -across, across)
    const room = Math.min(height / 2 + 0.6, (tz - 1) * 21)
    ty = clamp(ty, center - room, center + room)
  }
  function home() {
    tx = 0
    ty = center
    tz = 1
  }
  function magnify(factor, sx = w / 2, sy = h / 2) {
    const z = tz
    tz = clamp(z * factor, 1, 8)
    tx += ((sx - w * 0.5) * (1 / z - 1 / tz)) / base
    ty -= ((sy - h * 0.5) * (1 / z - 1 / tz)) / (base * cos)
    limit()
  }
  function pan(dx, dy) {
    tx -= dx / scale
    ty += dy / (scale * cos)
    limit()
  }
  function update(dt, shake = 0) {
    limit()
    const k = 1 - Math.exp(-21 * dt)
    x += (tx - x) * k
    y += (ty - y) * k
    zoom += (tz - zoom) * k
    scale = base * zoom
    camera.left = -(camera.right = w / (2 * scale))
    camera.bottom = -(camera.top = h / (2 * scale))
    camera.position.set(x, y + 250 * sin + shake, 250 * cos)
    camera.rotation.x = -elevation
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    return scale
  }
  function pick(bodies, sx, sy, touch) {
    let best = -1,
      cost = Infinity
    for (const b of bodies) {
      if (b.removed || b.reservoir || (b.prop && !b.protected)) continue
      const dx = scale * Math.cos(b.a) * b.length,
        dy = -scale * Math.sin(b.a) * b.length * cos
      const px = sx - w / 2 - scale * (b.x - x)
      const py = sy - h / 2 + scale * (b.y - y) * cos
      const z = b.prop ? 0 : scale * frontZ(b) * sin
      const radius = (b.width * scale) / 2
      const tolerance = radius + (touch ? 13 : 6)
      if (
        Math.abs(px) > Math.abs(dx) * 0.5 + tolerance ||
        Math.abs(py) > Math.abs(dy) * 0.5 + z + tolerance
      )
        continue
      // A cutaway has one exposed frame. Bridges are drawn with two faces.
      for (let side = 1; side >= (cutaway ? 1 : -1); side -= 2) {
        const qy = py - side * z
        const t = clamp((dx * px + dy * qy) / (dx * dx + dy * dy), -0.5, 0.5)
        const dist = Math.hypot(px - dx * t, qy - dy * t)
        const rank =
          (b.locked ? 3 : 0) +
          dist -
          Math.min(radius * 0.3, 1.2) +
          Math.abs(t) * 1.5 +
          (side < 0 ? 0.9 : 0)
        if (dist < tolerance && rank < cost) {
          best = b.id
          cost = rank
        }
      }
    }
    return best
  }
  return { camera, resize, update, pan, magnify, home, pick }
}
