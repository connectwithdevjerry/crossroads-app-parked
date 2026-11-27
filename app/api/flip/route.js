import decisions from '@/data/sample-decisions.json'
import { whatWouldFlip } from '@/lib/flip'

export const dynamic = 'force-dynamic'

function findDecision(id) {
  return decisions.find((d) => d.id === id)
}

// apply custom weights from the client, e.g. { salary: 6, family: 3 }
function withWeights(decision, weights) {
  if (!weights) return decision
  return {
    ...decision,
    criteria: decision.criteria.map((c) =>
      typeof weights[c.id] === 'number' && weights[c.id] > 0 ? { ...c, weight: weights[c.id] } : c
    ),
  }
}

export async function GET(req) {
  const id = new URL(req.url).searchParams.get('decision')
  const d = findDecision(id)
  if (!d) return Response.json({ error: `No decision called "${id}".` }, { status: 404 })
  return Response.json(whatWouldFlip(d))
}

export async function POST(req) {
  let body
  try {
    body = await req.json()
  } catch {
    return Response.json({ error: 'Send a JSON body with a decision id.' }, { status: 400 })
  }
  const d = findDecision(body.decision)
  if (!d) return Response.json({ error: `No decision called "${body.decision}".` }, { status: 404 })
  return Response.json(whatWouldFlip(withWeights(d, body.weights)))
}
