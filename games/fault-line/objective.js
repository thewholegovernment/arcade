// Measure surviving length along each original railway chord. A pitched
// segment earns credit only for the portion below the drop plane.
export function fallen(b, drop) {
  if (b.removed) return 1
  const half = Math.abs(Math.sin(b.a)) * b.length * 0.5,
    distance = b.y0 - drop - b.y
  if (distance >= half) return 1
  if (distance <= -half) return 0
  return 0.5 + distance / (2 * half)
}
export function progress(w) {
  let total = 0,
    down = 0
  for (const b of w.bodies)
    if (b.kind === 'deck' || b.kind === 'rail') {
      total += b.length
      down += b.length * fallen(b, w.level.drop)
    }
  return (down / total) * 100
}
