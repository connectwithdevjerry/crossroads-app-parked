// "what would flip this?" - sensitivity analysis
// For each criterion, find the smallest change to its weight (as a % of the
// current weight) that makes a different option win.
//
// FLIP_STRATEGY (Render environment variable) picks how it is worked out:
//   original       brute force + unbounded cache (the old behaviour, kept for comparison)
//   bounded-cache  brute force, but the cache is size-limited and keeps results only
//   direct         solves each crossing point exactly, no cache
//   direct-cached  direct, plus a small size-limited cache

import { getResults, calcScore, getWt } from "./scoring";

const STEP = 0.01; // percent
const MIN_PCT = -99;
const MAX_PCT = 300;
const CACHE_LIMIT = Number(process.env.FLIP_CACHE_LIMIT || 200);

const STRATEGY = process.env.FLIP_STRATEGY || "original";
const DEBUG = process.env.DEBUG_FLIP === "1";

// ---------- small size-limited cache (least recently used is evicted) ----------
class LruCache {
  constructor(limit) {
    this.limit = limit;
    this.map = new Map();
  }
  get(key) {
    if (!this.map.has(key)) return undefined;
    const v = this.map.get(key);
    this.map.delete(key);
    this.map.set(key, v); // move to newest
    return v;
  }
  set(key, value) {
    if (this.map.has(key)) this.map.delete(key);
    this.map.set(key, value);
    if (this.map.size > this.limit)
      this.map.delete(this.map.keys().next().value);
  }
  get size() {
    return this.map.size;
  }
}

const unboundedCache = new Map(); // original only
const lru = new LruCache(CACHE_LIMIT);

// ---------- brute force (unchanged search) ----------
function bruteForce(decision, keepTrace) {
  const winnerId = getResults(decision).winner.id;
  const flips = [];
  const trace = keepTrace ? [] : null;

  for (const crit of decision.criteria) {
    let found = null;
    const w0 = crit.weight;
    for (let i = 1; MIN_PCT <= -i * STEP || i * STEP <= MAX_PCT; i++) {
      for (const pct of [i * STEP, -i * STEP]) {
        if (pct < MIN_PCT || pct > MAX_PCT) continue;
        const newW = w0 * (1 + pct / 100);
        const tweaked = {
          ...decision,
          criteria: decision.criteria.map((c) =>
            c.id === crit.id ? { ...c, weight: newW } : { ...c },
          ),
        };
        const res = getResults(tweaked);
        if (trace && i % 4 === 0) {
          trace.push({
            criterion: crit.id,
            pct,
            weight: newW,
            scores: res.ranked.map((o) => ({ id: o.id, total: o.total })),
            winner: res.winner.id,
          });
        }
        if (res.winner.id !== winnerId && found == null) {
          found = {
            pct: Math.round(pct * 100) / 100,
            newWinner: res.winner.id,
          };
        }
      }
      if (found) break;
    }
    flips.push({
      criterion: crit.id,
      label: crit.label,
      weight: w0,
      flip: found,
    });
  }
  return { result: { winner: winnerId, flips }, trace };
}

// ---------- direct calculation ----------
// An option's score is (N + r*s*w) / (D + r*w), where w is the weight being changed,
// s is the option's rating on that criterion, r is 1 if it was rated (0 if not),
// and N, D are its weighted total and rated weight over the other criteria.
// Two options swap places where their scores are equal, which is a quadratic in w.
function parts(option, criteria, critId) {
  let N = 0;
  let D = 0;
  for (const c of criteria) {
    if (c.id === critId) continue;
    const s = option.scores[c.id];
    if (s == null) continue;
    N += getWt(c) * s;
    D += getWt(c);
  }
  const s = option.scores[critId];
  return { N, D, r: s == null ? 0 : 1, s: s ?? 0 };
}

function winnerAt(decision, critId, w) {
  const criteria = decision.criteria.map((c) =>
    c.id === critId ? { ...c, weight: w } : c,
  );
  let best = null;
  let bestScore = -Infinity;
  for (const o of decision.options) {
    const sc = calcScore(o, criteria);
    if (sc > bestScore) {
      bestScore = sc;
      best = o.id;
    }
  }
  return best;
}

function direct(decision) {
  const winner = getResults(decision).winner;
  const flips = decision.criteria.map((crit) => {
    const w0 = getWt(crit);
    const pw = parts(winner, decision.criteria, crit.id);
    let best = null;

    for (const other of decision.options) {
      if (other.id === winner.id) continue;
      const po = parts(other, decision.criteria, crit.id);
      // (N_o + r_o s_o w)(D_w + r_w w) - (N_w + r_w s_w w)(D_o + r_o w) = a w^2 + b w + k = 0
      const a = po.r * pw.r * (po.s - pw.s);
      const b =
        po.N * pw.r + po.r * po.s * pw.D - pw.N * po.r - pw.r * pw.s * po.D;
      const k = po.N * pw.D - pw.N * po.D;
      let roots = [];
      if (Math.abs(a) < 1e-12) {
        if (Math.abs(b) > 1e-12) roots = [-k / b];
      } else {
        const disc = b * b - 4 * a * k;
        if (disc >= 0)
          roots = [
            (-b + Math.sqrt(disc)) / (2 * a),
            (-b - Math.sqrt(disc)) / (2 * a),
          ];
      }
      for (const w of roots) {
        const pct = (w / w0 - 1) * 100;
        if (pct < MIN_PCT || pct > MAX_PCT || Math.abs(pct) < 1e-9) continue;
        // confirm the winner really changes just past this point (not a touch-and-return)
        const beyond = w0 * (1 + (pct + Math.sign(pct) * 1e-6) / 100);
        const newWinner = winnerAt(decision, crit.id, beyond);
        if (newWinner === winner.id) continue;
        if (
          !best ||
          Math.abs(pct) < Math.abs(best.exact) ||
          (Math.abs(pct) === Math.abs(best.exact) && pct > 0)
        ) {
          best = { exact: pct, newWinner };
        }
      }
    }
    return {
      criterion: crit.id,
      label: crit.label,
      weight: w0,
      flip: best
        ? { pct: Math.round(best.exact * 100) / 100, newWinner: best.newWinner }
        : null,
    };
  });
  return { winner: winner.id, flips };
}

// ---------- entry point ----------
export function whatWouldFlip(decision) {
  const t0 = performance.now();
  const key = JSON.stringify(decision);
  let result;
  let cacheSize = 0;

  if (STRATEGY === "bounded-cache" || STRATEGY === "direct-cached") {
    result = lru.get(key);
    if (!result) {
      result =
        STRATEGY === "direct-cached"
          ? direct(decision)
          : bruteForce(decision, false).result;
      lru.set(key, result);
    }
    cacheSize = lru.size;
  } else if (STRATEGY === "direct") {
    result = direct(decision);
  } else {
    // original
    const hit = unboundedCache.get(key);
    if (hit) {
      result = hit.result;
    } else {
      const out = bruteForce(decision, true);
      unboundedCache.set(key, out);
      result = out.result;
    }
    cacheSize = unboundedCache.size;
  }

  if (DEBUG) {
    const mem = process.memoryUsage();
    console.log(
      `[flip] strategy=${STRATEGY} ${decision.id} ms=${(performance.now() - t0).toFixed(1)} cacheEntries=${cacheSize} ` +
        `heapUsedMB=${(mem.heapUsed / 1048576).toFixed(1)} rssMB=${(mem.rss / 1048576).toFixed(1)}`,
    );
  }
  return result;
}

export const flipStrategy = STRATEGY;
