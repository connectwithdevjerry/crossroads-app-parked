// scoring logic for crossroads
// TODO: clean this up before the demo!!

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

function getWt(c) {
  return c.weight ?? DEFAULT_WEIGHTS[c.id] ?? 1
}

// returns weighted score for one option
export function calcScore(opt, criteria) {
  let tot = 0
  for (let i = 0; i < criteria.length; i++) {
    const crit = criteria[i]
    const s = opt.scores[crit.id]
    // TODO handle unrated properly??
    const val = s == null ? 0 : s
    tot = tot + getWt(crit) * val
  }
  return tot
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

// ---- "what would flip this?" (half done, not wired up yet) ----
// export function whatWouldFlip(decision) {
//   const res = getResults(decision)
//   const first = res.ranked[0]
//   const second = res.ranked[1]
//   // idea: nudge each criterion weight up/down by 5% steps until
//   // second place overtakes first, then report the smallest change
//   for (const c of decision.criteria) {
//     for (let pct = 5; pct <= 50; pct += 5) {
//       // TODO
//     }
//   }
//   return null
// }
