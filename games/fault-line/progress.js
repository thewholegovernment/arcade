const key = (level) => 'faultLine.v1.' + level.id
export function record(level) {
  try {
    const saved = JSON.parse(localStorage.getItem(key(level)))
    if (saved) return saved
    if (level.id === 'pine-river-trestle') {
      const cost = Number(localStorage.getItem('faultBest'))
      if (cost > 0) return { cost, completed: true, onBudget: cost <= level.budget }
    }
  } catch {}
  return {}
}
export function complete(level, state) {
  const old = record(level)
  const cost = Math.min(old.cost ?? Infinity, state.cost)
  const best = {
    completed: true,
    onBudget: cost <= level.budget,
    cost,
    count: Math.min(old.count ?? Infinity, state.count),
    plan: state.cost === cost ? [...state.selected] : old.plan,
  }
  try {
    localStorage.setItem(key(level), JSON.stringify(best))
    if (level.id === 'pine-river-trestle') localStorage.setItem('faultBest', cost)
  } catch {}
  return best
}
