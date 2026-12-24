export const starsFor = (level, cost) =>
  cost == null ? 0 : cost <= level.expert ? 3 : cost <= level.budget ? 2 : 1
const key = (level) => 'faultLine.v1.' + level.id
export function record(level) {
  try {
    const saved = JSON.parse(localStorage.getItem(key(level)))
    if (saved) return { ...saved, stars: Math.max(saved.stars || 0, starsFor(level, saved.cost)) }
    if (level.id === 'pine-river-trestle') {
      const cost = Number(localStorage.getItem('faultBest'))
      if (cost > 0)
        return {
          stars: starsFor(level, cost),
          cost,
          completed: true,
          onBudget: cost <= level.budget,
        }
    }
  } catch {}
  return { stars: 0 }
}
export function complete(level, state) {
  const old = record(level)
  const cost = Math.min(old.cost ?? Infinity, state.cost)
  const best = {
    completed: true,
    stars: Math.max(old.stars, starsFor(level, cost)),
    onBudget: cost <= level.budget,
    cost,
    count: Math.min(old.count ?? Infinity, state.count),
    ...(level.sequential
      ? {
          sequence:
            state.cost === cost
              ? { stages: [...state.stages], delays: state.delays.slice() }
              : old.sequence,
        }
      : {}),
    plan: state.cost === cost ? [...state.selected] : old.plan,
  }
  try {
    localStorage.setItem(key(level), JSON.stringify(best))
    if (level.id === 'pine-river-trestle') localStorage.setItem('faultBest', cost)
  } catch {}
  return best
}
