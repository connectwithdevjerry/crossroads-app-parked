'use client'
import { useEffect, useState } from 'react'

function describe(f, names) {
  if (!f.flip) return `No change to this weight (from −99% to +300%) changes the answer.`
  const dir = f.flip.pct > 0 ? 'Raise' : 'Lower'
  return `${dir} its weight by ${Math.abs(f.flip.pct).toFixed(2)}% and ${names[f.flip.newWinner] ?? f.flip.newWinner} comes out ahead.`
}

export default function FlipPanel({ decisionId, names }) {
  const [data, setData] = useState(null)
  const [err, setErr] = useState(null)

  useEffect(() => {
    fetch(`/api/flip?decision=${decisionId}`)
      .then(async (r) => {
        if (!r.ok) throw new Error(`The server answered ${r.status}. Reload the page to try again.`)
        return r.json()
      })
      .then(setData)
      .catch((e) => setErr(e.message))
  }, [decisionId])

  return (
    <section className="flip">
      <h2>What would flip this?</h2>
      {err && <p className="flip-error">{err}</p>}
      {!err && !data && <p className="flip-loading">Working out how much each weight would need to change…</p>}
      {data && (
        <ul className="flip-list">
          {data.flips.map((f) => (
            <li key={f.criterion}>
              <strong>{f.label}</strong> <span>{describe(f, names)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
