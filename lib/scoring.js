// scoring logic for crossroads
// TODO: clean this up!!

const MAX = 10 // scores are 1-10

// hard-coded fallback weights from the first prototype, still used if a criterion has no weight
// TODO: move these into the decision data / config?
const DEFAULT_WEIGHTS = {
  salary: 5,
  family: 4,
  growth: 3,
  cost: 2,
  performance: 5,
  battery: 4,
  price: 3,
  build: 2,
}

export function getWt(c) {
  return c.weight ?? DEFAULT_WEIGHTS[c.id] ?? 1
}

// weighted score for one option, normalised over the criteria it was actually rated on
// (fixed the unrated = 0 bug in v0.2)
export function calcScore(opt, criteria) {
  let tot = 0
  let ratedWt = 0
  for (let i = 0; i < criteria.length; i++) {
    const crit = criteria[i]
    const s = opt.scores[crit.id]
    if (s == null) continue
    tot = tot + getWt(crit) * s
    ratedWt = ratedWt + getWt(crit)
  }
  return ratedWt === 0 ? 0 : tot / ratedWt
}

// which criterion contributed the most to this option's score
function biggestFactor(o, criteria) {
  let best = null
  let bestVal = -1
  criteria.forEach((c) => {
    const sc = o.scores[c.id]
    if (sc == null) return
    const contrib = getWt(c) * sc
    if (contrib > bestVal) {
      bestVal = contrib
      best = c
    }
  })
  return best
}

export function getResults(decision) {
  const ranked = decision.options
    .map((o) => ({
      ...o,
      total: calcScore(o, decision.criteria),
      topFactor: biggestFactor(o, decision.criteria),
    }))
    .sort((a, b) => b.total - a.total)

  return {
    ranked,
    winner: ranked[0],
    maxScore: MAX,
  }
}
