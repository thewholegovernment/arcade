// A single append-only tape shared by every delayed head. Allocate one
// page per 1024 frames without relocating older data. Speed is constant.
const size = 1024
export function recording(speed) {
  const pages = []
  const bounces = new Map()
  let last = -1
  function write(p, bounce) {
    last++
    const s = last % size
    if (!s) pages.push(new Float64Array(size * 4))
    const page = pages[pages.length - 1],
      i = s * 4
    page[i] = p.x
    page[i + 1] = p.y
    page[i + 2] = p.a
    page[i + 3] = p.w
    if (bounce) bounces.set(last, bounce)
  }
  // Fractional tick reads. Reuse caller-owned outputs in the hot path.
  function read(tick, out = {}) {
    const t = Math.max(0, Math.min(tick, last))
    const n = Math.floor(t),
      f = t - n
    const a = pages[Math.floor(n / size)],
      i = (n % size) * 4
    out.x = a[i]
    out.y = a[i + 1]
    out.a = a[i + 2]
    out.w = a[i + 3]
    out.speed = speed
    if (!f) return out
    const b = pages[Math.floor((n + 1) / size)],
      j = ((n + 1) % size) * 4
    const hit = bounces.get(n + 1)
    out.w += (b[j + 3] - out.w) * f
    if (hit && f < hit.k) {
      const u = f / hit.k
      out.x += (hit.x - out.x) * u
      out.y += (hit.y - out.y) * u
      out.a += (hit.before - out.a) * u
    } else {
      if (hit) {
        out.x = hit.x
        out.y = hit.y
        out.a = hit.after
      }
      const u = hit ? (f - hit.k) / (1 - hit.k) : f
      out.x += (b[j] - out.x) * u
      out.y += (b[j + 1] - out.y) * u
      out.a += (b[j + 2] - out.a) * u
    }
    return out
  }
  return {
    write,
    read,
    bounces,
    get last() {
      return last
    },
  }
}

// First instant of contact between two moving circles, in relative
// coordinates. The trails and every other pair of copies are ignored.
export function sweep(x, y, endX, endY, radius) {
  const c = x * x + y * y - radius * radius
  if (c <= 0) return 0
  const vx = endX - x,
    vy = endY - y
  const dot = x * vx + y * vy
  if (dot >= 0) return Infinity
  const a = vx * vx + vy * vy
  const d = dot * dot - a * c
  if (d < 0) return Infinity
  const f = c / (-dot + Math.sqrt(d))
  return f <= 1 ? f : Infinity
}

export function impact(tape, tick, delay, radius, scratch) {
  const other = tick - delay
  const a = tape.bounces.get(tick),
    b = tape.bounces.get(other)
  const p = scratch.p,
    q = scratch.q
  let lo = 0
  tape.read(tick - 1, p)
  tape.read(other - 1, q)
  while (lo < 1) {
    const hi = Math.min(a && a.k > lo ? a.k : 1, b && b.k > lo ? b.k : 1)
    const x = p.x - q.x,
      y = p.y - q.y
    tape.read(tick - 1 + hi, p)
    tape.read(other - 1 + hi, q)
    const f = sweep(x, y, p.x - q.x, p.y - q.y, radius)
    if (f <= 1) return lo + (hi - lo) * f
    lo = hi
  }
  return Infinity
}
