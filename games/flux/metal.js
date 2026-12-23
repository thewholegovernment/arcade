// The studio reflection is a small normal-indexed texture, generated once.
// Liquid and solid sample the same lights. No image or GPU dependencies.
const size = 384
const clamp = (x) => Math.min(255, Math.max(0, Math.round(x)))
const exp = Math.exp
function studio() {
  const pixels = new Uint32Array(size * size)
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      let x = (i * 2) / (size - 1) - 1,
        y = (j * 2) / (size - 1) - 1
      const d = Math.sqrt(x * x + y * y)
      if (d > 1) {
        x /= d
        y /= d
      }
      const z = Math.sqrt(Math.max(0, 1 - x * x - y * y))
      // Direction of the reflected view ray.
      const u = 2 * x * z,
        v = 2 * y * z,
        w = 2 * z * z - 1
      const h = v + 0.21 * u + 0.07 * Math.sin(5 * u + 2 * w) + 0.13 * w
      const band = (a, b) => exp(-(a * a) / (b * b))
      const sky = h < 0 ? 89 + 121 * band(h + 0.15, 0.28) - 62 * band(u - 0.62, 0.37) : 5 + 48 * h
      const lower =
        173 * band(h - 0.84, 0.104) * (0.74 - 0.31 * u) +
        96 * band(h - 0.944, 0.016) * (0.8 - 0.34 * u)
      const stripe =
        94 * band(h + 0.06, 0.025) +
        172 * band(h - 0.54 + 0.07 * u, 0.023) * Math.max(0, -u) +
        70 * band(h + 0.36, 0.028) * Math.max(0, -u)
      const softbox = 204 * band(v + 0.65 - 0.22 * u, 0.072) * band(u + 0.37, 0.36)
      const panel =
        (Math.abs(u + 0.4) < 0.31 && Math.abs(v + 0.72 - 0.23 * u) < 0.158 ? 108 : 0) *
        Math.max(0, w)
      const strip = 270 * band(u - 0.84 + 0.18 * v, 0.044) * band(v + 0.34, 0.42)
      const wall = 100 * band(u + 0.95 + 0.24 * v, 0.102)
      const rim = 181 * band(z - 0.204, 0.068)
      const shadow = 1 - 0.81 * band(w + 0.43, 0.115)
      const silver = (sky + lower + stripe + softbox + panel + strip + wall) * shadow + rim
      const blue =
        band(z - 0.43, 0.12) * 0.8 + band(u - 0.85, 0.14) * 0.4 + band(h - 0.55, 0.4) * 0.16
      const lilac = band(h - 0.28, 0.09) * band(u + 0.4, 0.55) + band(u + 0.93, 0.1)
      const glint = 142 * band(w - 0.57, 0.052) * band(v + 0.75, 0.16)
      const r = clamp(silver * 0.92 + blue * 33 + lilac * 100 + glint + 3)
      const g = clamp(silver * 0.99 + blue * 61 + lilac * 75 + glint + 4)
      const b = clamp(silver * 1.07 + blue * 96 + lilac * 138 + glint + 11)
      pixels[j * size + i] = (255 << 24) | (b << 16) | (g << 8) | r
    }
  return pixels
}
let map
const side = 320
export function mercury() {
  map ??= studio()
  const surface = document.createElement('canvas')
  surface.width = surface.height = side
  const ctx = surface.getContext('2d')
  const frame = ctx.createImageData(side, side)
  const pixels = new Uint32Array(frame.data.buffer)
  const field = new Float32Array(side * side)
  const lookup = (x, y) =>
    map[Math.round((y + 1) * 0.5 * (size - 1)) * size + Math.round((x + 1) * 0.5 * (size - 1))]
  const dot = document.createElement('canvas')
  dot.width = dot.height = 240
  const dc = dot.getContext('2d')
  const sample = dc.createImageData(240, 240),
    values = new Uint32Array(sample.data.buffer)
  for (let i = 0; i < 57600; i++) {
    const x = ((i % 240) - 119.5) / 120,
      y = (Math.floor(i / 240) - 119.5) / 120
    if (x * x + y * y <= 1) values[i] = lookup(x, y)
  }
  dc.putImageData(sample, 0, 0)
  const small = document.createElement('canvas')
  small.width = small.height = 28
  const mini = small.getContext('2d')
  mini.imageSmoothingQuality = 'high'
  mini.drawImage(dot, 0, 0, 28, 28)
  function bead(c, x, y, r) {
    c.drawImage(r < 8 ? small : dot, x - r, y - r, 2 * r, 2 * r)
  }
  // Rasterize only the moving patch. Larger kernels make normals vary
  // smoothly across the interior, even when the particles flatten into a film.
  function paint(c, particles, r, time, quality, wave = 0) {
    let x0 = Infinity,
      y0 = Infinity,
      x1 = -Infinity,
      y1 = -Infinity
    for (const p of particles) {
      x0 = Math.min(x0, p.x)
      x1 = Math.max(x1, p.x)
      y0 = Math.min(y0, p.y)
      y1 = Math.max(y1, p.y)
    }
    const margin = r * 3
    const k = Math.min(quality, (side - 5) / (Math.max(x1 - x0, y1 - y0) + margin * 2))
    const width = Math.ceil((x1 - x0 + margin * 2) * k) + 3
    const height = Math.ceil((y1 - y0 + margin * 2) * k) + 3
    x0 -= margin + 1 / k
    y0 -= margin + 1 / k
    const R = k * r * 6,
      inv = 1 / (R * R)
    field.fill(0, 0, height * side)
    for (const p of particles) {
      const x = (p.x - x0) * k,
        y = (p.y - y0) * k
      // Fragments with few neighbors need a smaller kernel to retain
      // their own surface as they separate.
      let count = 0
      for (const q of particles) {
        const dx = p.x - q.x,
          dy = p.y - q.y
        count += Math.max(0, 1 - (dx * dx + dy * dy) / (r * r * 15))
      }
      const weight = Math.max(1, 4.2 / count)
      const reach = R / Math.sqrt(weight),
        falloff = inv * weight
      const left = Math.max(0, Math.floor(x - reach)),
        right = Math.min(width, Math.ceil(x + reach))
      const bottom = Math.min(height, Math.ceil(y + reach))
      for (let j = Math.max(0, Math.floor(y - reach)); j < bottom; j++) {
        const h = 1 - (j - y) * (j - y) * falloff
        let offset = j * side + left
        for (let i = left; i < right; i++) {
          const w = h - (i - x) * (i - x) * falloff
          if (w > 0) field[offset] += w * w * w * weight
          offset++
        }
      }
    }
    const ax = 0.07 * Math.sin(time * 1.6),
      ay = 0.054 * Math.cos(time * 2.3)
    const normal = r * k * 0.57
    for (let j = 0; j < height; j++) {
      let at = j * side
      const dy = ay + wave * 0.15 * Math.sin((j * 1.05) / (k * r) + time * 22)
      for (let i = 0; i < width; i++, at++) {
        const h = field[at] - 2.94
        if (h < -0.3) {
          pixels[at] = 0
          continue
        }
        const u = (field[at - 1] - field[at + 1]) * normal + ax
        const v = (field[at - side] - field[at + side]) * normal + dy
        const scale = 1 / Math.sqrt(u * u + v * v + Math.max(0.001, h))
        const rgba = lookup(u * scale, v * scale)
        pixels[at] = h > 0.3 ? rgba : (rgba & 0xffffff) | ((127.5 + h * 425) << 24)
      }
    }
    ctx.putImageData(frame, 0, 0, 0, 0, width, height)
    c.drawImage(surface, 0, 0, width, height, x0 - 0.5 / k, y0 - 0.5 / k, width / k, height / k)
  }
  return { paint, bead }
}
