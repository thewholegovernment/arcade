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

// A capsule's axis stops one radius short of the visible ends.
export function envelope(b) {
  const r = b.width / 2,
    half = Math.max(0, b.length / 2 - r)
  const dx = r + half * Math.abs(Math.cos(b.a)),
    dy = r + half * Math.abs(Math.sin(b.a))
  return { left: b.x - dx, right: b.x + dx, top: b.y + dy, bottom: b.y - dy }
}
function inside(e, zone) {
  return (
    e.left >= zone.left && e.right <= zone.right && e.bottom >= zone.bottom && e.top <= zone.top
  )
}
function overlaps(e, zone) {
  return e.left < zone.right && e.right > zone.left && e.top > zone.bottom && e.bottom < zone.top
}
function highest(parts) {
  let top = 0
  for (const b of parts) if (!b.removed) top = Math.max(top, envelope(b).top)
  return top
}
function selected(b, rule) {
  if (b.mass < (rule.minMass ?? 0)) return false
  if (rule.id != null) return b.id === rule.id
  if (rule.groups) return rule.groups.includes(b.group)
  return !rule.group || b.group === rule.group
}

// Compile group membership once per attempt. Irreversible events are retained
// separately from reversible goals (for example a beam bouncing out of a zone).
export function assessment(w) {
  const rules = w.level.conditions.map((rule) => {
    const parts = w.bodies.filter((b) => selected(b, rule))
    if (!parts.length) throw Error('Empty objective: ' + rule.label)
    const result = { label: rule.label, ok: false, reason: '', value: '', percent: 0 }
    const original = highest(parts)
    const excursions = new Map()
    function fail(reason, b) {
      result.reason = reason
      if (b) {
        b.damaged = reason
        result.culprit = b.id
      }
    }
    function update() {
      const r = rule
      if (result.culprit != null) return
      result.reason = ''
      switch (r.type) {
        case 'demolition': {
          let total = 0,
            down = 0
          for (const b of parts) {
            total += b.length
            down +=
              b.length *
              (r.displacement
                ? Number(b.removed || Math.hypot(b.x - b.x0, b.y - b.y0) >= r.displacement)
                : fallen(b, r.elevation == null ? r.drop : b.y0 - r.elevation))
          }
          result.percent = (100 * down) / total
          result.value = Math.floor(result.percent) + '%'
          if (result.percent < r.percent)
            fail('Only ' + result.value + ' down · need ' + r.percent + '%')
          break
        }
        case 'height': {
          const y = highest(parts)
          result.value = (Math.ceil(y * 10) / 10).toFixed(1) + ' m'
          result.percent = Math.min(
            100,
            Math.max(0, ((original - y) * 100) / (original - r.elevation)),
          )
          if (y > r.elevation) fail('Still ' + result.value + ' high · limit ' + r.elevation + ' m')
          break
        }
        case 'preserve': {
          const name = r.name ?? r.label
          for (const b of parts) {
            if (b.removed || b.broken) {
              fail(name + ' lost a connection', b)
              break
            }
            if (b.impact >= r.impact) {
              fail(name + ' damaged by impact', b)
              break
            }
            if (r.damage && b.ends.some((e) => e.damage >= r.damage)) {
              fail(name + ' joint overstressed', b)
              break
            }
            const drift = Math.hypot(b.x - b.x0, b.y - b.y0) > r.limit
            const tilt = Math.abs(b.a - b.a0) > r.rotation
            // Require a sustained excursion before counting a shift or tilt.
            const frames = drift || tilt ? (excursions.get(b) || 0) + 1 : 0
            excursions.set(b, frames)
            if (frames >= 30) {
              fail(name + (drift ? ' shifted too far' : ' tipped over'), b)
              break
            }
          }
          if (result.culprit != null) for (const b of parts) b.damaged = result.reason
          break
        }
        case 'contain':
          for (const b of parts)
            if (!b.removed) {
              const e = envelope(b)
              if (e.left < r.left || e.right > r.right) {
                result.side = e.left < r.left ? 'west' : 'east'
                fail('Debris crossed the ' + result.side + ' boundary', b)
                break
              }
            }
          break
        case 'clearance':
          if (parts.some((b) => !b.removed && overlaps(envelope(b), r)))
            fail(r.label + ' obstructed')
          break
        case 'delivery':
          if (parts.some((b) => b.removed || !inside(envelope(b), r)))
            fail(r.label + ' outside target')
          break
        default:
          throw Error('Unknown objective ' + r.type)
      }
      result.ok = !result.reason
    }
    return { update, result }
  })
  const checks = rules.map((r) => r.result)
  let quiet = 0,
    failures = w.failures
  return function evaluate(state, elapsed) {
    // Contacts carry the normal impulse after all solver passes. Reading the
    // impulse avoids mistaking fast but glancing contact for a hard strike.
    if (state.mode !== 'plan' && w.tick !== 0)
      for (const h of w.space.hits) {
        if (h.a.protected) h.a.impact = Math.max(h.a.impact || 0, h.f)
        if (h.b.protected) h.b.impact = Math.max(h.b.impact || 0, h.f)
      }
    for (const r of rules) r.update()
    state.checks = checks
    state.progress = checks[0].percent
    if (state.mode === 'plan') return
    const loss = checks.find((c) => c.culprit != null)
    if (elapsed < 0) {
      state.feedback = loss?.reason ?? 'Sequence running'
      return
    }
    const moving =
      w.failures !== failures ||
      w.bodies.some(
        (b) =>
          !b.removed &&
          (((b.mass > 0.12 || b.protected) &&
            Math.hypot(b.vx, b.vy) + Math.abs(b.w) * b.length * 0.5 >
              (b.protected ? 0.12 : 0.62)) ||
            b.ends.some((e) => e.alive && e.n.active && e.util > 1.015)),
      )
    failures = w.failures
    quiet = moving ? 0 : quiet + 1
    state.feedback = loss?.reason ?? 'Settling…'
    if (elapsed < 420 || quiet < 120) {
      if (elapsed < 1440) return
      state.feedback = loss?.reason ?? 'Unstable after 12 s'
      state.result = 'lost'
      return
    }
    const issue = loss ?? checks.find((c) => !c.ok)
    state.result = issue ? 'lost' : 'won'
    state.feedback = issue?.reason ?? 'All objectives met'
  }
}
