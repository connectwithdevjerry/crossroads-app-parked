// "what would flip this?" - sensitivity analysis
// For each criterion, find the smallest change to its weight (as a % of the
// current weight) that makes a different option win.
//
// v1: brute force. step through every weight change and rescore everything.
// works fine locally (~200ms on my laptop) so shipping it.
// TODO: perf? cache should help

import { getResults } from './scoring'

const STEP = 0.01 // percent. smaller = more accurate
const MIN_PCT = -99
const MAX_PCT = 300

// cache every result so repeat requests are instant
// keyed by the full decision so custom weights get their own entry
const cache = new Map()

const DEBUG = process.env.DEBUG_FLIP === '1'

export function whatWouldFlip(decision) {
  const key = JSON.stringify(decision)
  if (cache.has(key)) {
    return cache.get(key).result
  }

  const t0 = Date.now()
  const base = getResults(decision)
  const winnerId = base.winner.id

  const flips = []
  const trace = [] // keep every step so we can chart it later (TODO chart)

  for (const crit of decision.criteria) {
    let found = null
    const w0 = crit.weight

    // search up and down from the current weight, nearest first
    for (let i = 1; MIN_PCT <= -i * STEP || i * STEP <= MAX_PCT; i++) {
      for (const pct of [i * STEP, -i * STEP]) {
        if (pct < MIN_PCT || pct > MAX_PCT) continue
        const newW = w0 * (1 + pct / 100)
        const tweaked = {
          ...decision,
          criteria: decision.criteria.map((c) => (c.id === crit.id ? { ...c, weight: newW } : { ...c })),
        }
        const res = getResults(tweaked)
        // every 4th step is plenty for a chart
        if (i % 4 === 0) trace.push({
          criterion: crit.id,
          pct,
          weight: newW,
          scores: res.ranked.map((o) => ({ id: o.id, total: o.total })),
          winner: res.winner.id,
        })
        if (res.winner.id !== winnerId && found == null) {
          found = { pct: Math.round(pct * 100) / 100, newWinner: res.winner.id }
        }
      }
      if (found) break
    }

    flips.push({
      criterion: crit.id,
      label: crit.label,
      weight: w0,
      flip: found, // null = nothing in range flips it
    })
  }

  const result = { winner: winnerId, flips }
  cache.set(key, { result, trace })

  if (DEBUG) {
    const mem = process.memoryUsage()
    console.log(
      `[flip] ${decision.id} ms=${Date.now() - t0} steps=${trace.length} cacheEntries=${cache.size} ` +
        `heapUsedMB=${(mem.heapUsed / 1048576).toFixed(1)} rssMB=${(mem.rss / 1048576).toFixed(1)}`
    )
  }

  return result
}
