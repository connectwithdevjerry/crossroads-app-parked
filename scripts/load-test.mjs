#!/usr/bin/env node
// load test for /api/flip
// usage: node scripts/load-test.mjs <baseUrl> [--requests 200] [--concurrency 8] [--repeat 0.5] [--seed 42]
//   --repeat  share of requests that ask for the default weights (the rest send custom weights)
//   --seed    same seed = same sequence of requests, so runs are comparable

const args = process.argv.slice(2)
const base = (args.find((a) => !a.startsWith('--')) || 'http://localhost:3000').replace(/\/$/, '')
const opt = (name, def) => {
  const i = args.indexOf(`--${name}`)
  return i >= 0 ? Number(args[i + 1]) : def
}
const TOTAL = opt('requests', 200)
const CONC = opt('concurrency', 8)
const REPEAT = opt('repeat', 0.5)
const SEED = opt('seed', 42)

// small seeded random generator so every run sends the same requests
function rng(seed) {
  let t = seed >>> 0
  return () => {
    t += 0x6d2b79f5
    let r = Math.imul(t ^ (t >>> 15), 1 | t)
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r)
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296
  }
}
const rand = rng(SEED)

const CRITERIA = {
  'job-offer': ['salary', 'family', 'growth', 'cost'],
  laptop: ['performance', 'battery', 'price', 'build'],
}

const plan = Array.from({ length: TOTAL }, (_, i) => {
  const decision = i % 2 === 0 ? 'job-offer' : 'laptop'
  if (rand() < REPEAT) return { decision }
  const weights = Object.fromEntries(CRITERIA[decision].map((c) => [c, Math.round((1 + rand() * 9) * 10) / 10]))
  return { decision, weights }
})

const times = []
const statuses = {}
let next = 0
let done = 0

async function one(req) {
  const t0 = performance.now()
  let status
  try {
    const res = req.weights
      ? await fetch(`${base}/api/flip`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(req),
          signal: AbortSignal.timeout(30000),
        })
      : await fetch(`${base}/api/flip?decision=${req.decision}`, { signal: AbortSignal.timeout(30000) })
    await res.arrayBuffer()
    status = String(res.status)
  } catch (e) {
    status = e.name === 'TimeoutError' ? 'timeout' : 'network error'
  }
  const ms = performance.now() - t0
  statuses[status] = (statuses[status] || 0) + 1
  if (status === '200') times.push(ms)
  done++
  if (done % 25 === 0) process.stdout.write(`  ${done}/${TOTAL} done\n`)
}

async function worker() {
  while (next < TOTAL) await one(plan[next++])
}

const pct = (arr, p) => {
  if (!arr.length) return NaN
  const s = [...arr].sort((a, b) => a - b)
  return s[Math.min(s.length - 1, Math.ceil((p / 100) * s.length) - 1)]
}

console.log(`Load test: ${TOTAL} requests, ${CONC} at a time, ${Math.round(REPEAT * 100)}% default weights, seed ${SEED}`)
console.log(`Target: ${base}/api/flip\n`)
const start = performance.now()
await Promise.all(Array.from({ length: CONC }, worker))
const secs = (performance.now() - start) / 1000

const ok = statuses['200'] || 0
console.log(`\nFinished in ${secs.toFixed(1)}s (${(TOTAL / secs).toFixed(1)} requests/s)`)
console.log(`Responses: ${Object.entries(statuses).map(([k, v]) => `${k} × ${v}`).join(', ')}`)
console.log(`Successful: ${ok}/${TOTAL} (${((ok / TOTAL) * 100).toFixed(1)}%)`)
console.log(`Response time (successful only): p50 ${pct(times, 50).toFixed(0)} ms, p95 ${pct(times, 95).toFixed(0)} ms, max ${Math.max(...times).toFixed(0)} ms`)
