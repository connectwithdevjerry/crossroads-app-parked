import decisions from "@/data/sample-decisions.json";
import { whatWouldFlip, flipStrategy } from "@/lib/flip";
export const dynamic = "force-dynamic";
// Render calls this before sending traffic to a new deploy.
// It runs one real flip calculation, so a broken strategy fails the check.
export async function GET() {
  try {
    const t0 = performance.now();
    const result = whatWouldFlip(decisions[0]);
    if (!result?.flips?.length) throw new Error("empty result");
    return Response.json({
      ok: true,
      strategy: flipStrategy,
      ms: Math.round(performance.now() - t0),
    });
  } catch (e) {
    return Response.json({ ok: false, error: e.message }, { status: 500 });
  }
}
