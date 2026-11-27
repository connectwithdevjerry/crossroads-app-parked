import Link from 'next/link'
import { notFound } from 'next/navigation'
import decisions from '@/data/sample-decisions.json'
import { getResults } from '@/lib/scoring'
import FlipPanel from './FlipPanel'

export function generateStaticParams() {
  return decisions.map((d) => ({ id: d.id }))
}

export function generateMetadata({ params }) {
  const d = decisions.find((x) => x.id === params.id)
  return { title: d ? `${d.title} | Crossroads` : 'Crossroads' }
}

export default function DecisionPage({ params }) {
  const decision = decisions.find((d) => d.id === params.id)
  if (!decision) notFound()

  const { ranked, winner, maxScore } = getResults(decision)
  console.log(`[crossroads] scored "${decision.id}": winner=${winner.id}`)

  return (
    <>
      <Link href="/" className="back">All decisions</Link>
      <h1>{decision.question}</h1>

      <div className="sign" role="status">
        <p className="sign-label">Go with</p>
        <p className="sign-choice">{winner.name}</p>
      </div>
      {winner.topFactor && (
        <p className="because">
          Mainly because of <strong>{winner.topFactor.label.toLowerCase()}</strong>, the criterion that added most to its score.
        </p>
      )}

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col">Option</th>
              {decision.criteria.map((c) => (
                <th scope="col" key={c.id}>
                  {c.label}
                  <span className="weight">weight {c.weight}</span>
                </th>
              ))}
              <th scope="col">Score</th>
            </tr>
          </thead>
          <tbody>
            {ranked.map((o) => (
              <tr key={o.id} className={o.id === winner.id ? 'is-winner' : undefined}>
                <td>{o.name}</td>
                {decision.criteria.map((c) => (
                  <td key={c.id}>
                    {o.scores[c.id] == null ? <span className="unrated">not rated</span> : o.scores[c.id]}
                  </td>
                ))}
                <td className="total">
                  {o.total.toFixed(2)} / {maxScore}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="footnote">Each criterion is rated from 1 to 10. Options are ranked by weighted score.</p>
      <FlipPanel decisionId={decision.id} names={Object.fromEntries(decision.options.map((o) => [o.id, o.name]))} />
    </>
  )
}
