#!/usr/bin/env node
// Compares /api/flip against the answer key (input 2).
// usage: node scripts/check-answers.mjs <baseUrl> <path to answer key json>
import fs from "node:fs";
const base = (process.argv[2] || "http://localhost:3000").replace(/\/$/, "");
const keyPath = process.argv[3] || "answer-key.json";
const key = JSON.parse(fs.readFileSync(keyPath, "utf8"));
const TOL = 0.0101;
let failures = 0;
for (const d of key.decisions) {
  const res = await fetch(`${base}/api/flip?decision=${d.id}`);
  const got = await res.json();
  if (got.winner !== d.expected.winner) {
    console.log(`FAIL ${d.id}: winner ${got.winner}, expected
${d.expected.winner}`);
    failures++;
  }
  for (const exp of d.expected.flips) {
    const g = got.flips.find((f) => f.criterion === exp.criterion);
    const gp = g?.flip?.pct ?? null;
    const ok =
      (exp.pct === null && gp === null) ||
      (exp.pct !== null &&
        gp !== null &&
        Math.abs(gp - exp.pct) <= TOL &&
        g.flip.newWinner === exp.newWinner);
    console.log(
      `${ok ? "PASS" : "FAIL"} ${d.id} / ${exp.criterion}: got ${
        gp ?? "none"
      }${g?.flip ? ` → ${g.flip.newWinner}` : ""}, expected ${
        exp.pct ?? "none"
      }${exp.newWinner ? ` → ${exp.newWinner}` : ""}`,
    );
    if (!ok) failures++;
  }
}
console.log(
  failures ? `\n${failures} check(s) failed.` : "\nAll checks passed.",
);
process.exit(failures ? 1 : 0);
