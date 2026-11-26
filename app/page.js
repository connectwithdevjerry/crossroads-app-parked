import Link from 'next/link'
import decisions from '@/data/sample-decisions.json'

export default function Home() {
  return (
    <>
      <h1>Which way should you go?</h1>
      <p className="lede">
        Pick a decision to see how each option scores against what matters to you, and which one comes out ahead.
      </p>
      <ul className="decision-list">
        {decisions.map((d) => (
          <li key={d.id}>
            <Link href={`/decisions/${d.id}`} className="decision-link">
              <span className="decision-title">{d.title}</span>
              <span className="decision-meta">
                {d.options.length} options, {d.criteria.length} criteria
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}
