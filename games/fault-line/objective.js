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
  const { objective = {}, drop } = w.level
  const { kinds = ['deck', 'rail'], group, preserve, displacement, target, elevation } = objective
  const moved = (b) => Math.hypot(b.x - b.x0, b.y - b.y0)
  if (
    preserve &&
    w.bodies.some((b) => b.group === preserve.group && (b.removed || moved(b) > preserve.limit))
  )
    return 0
  if (target !== undefined) {
    const b = w.bodies[target]
    return b.removed ? 0 : Math.max(0, Math.min(100, (100 * (b.y0 - b.y)) / (b.y0 - elevation)))
  }
  let total = 0,
    down = 0
  for (const b of w.bodies)
    if (group ? b.group === group : kinds.includes(b.kind)) {
      total += b.length
      down +=
        b.length *
        (displacement
          ? Number(b.removed || moved(b) >= displacement)
          : fallen(b, elevation === undefined ? drop : b.y0 - elevation))
    }
  return total ? (down / total) * 100 : 0
}
