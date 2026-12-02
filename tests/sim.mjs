import { createSession, nextProbe, answerProbe } from "../app/engine/diagnose.js";
import { makeRng } from "../app/engine/rng.js";

const belief = process.argv[2] || "m.add.across";
const skillId = process.argv[3] || "frac.add";
const rng = makeRng("demo");
const s = createSession({ skillId, seed: "demo-seed" });
let guard = 0;
while (!s.finished && guard++ < 8) {
  const p = nextProbe(s);
  if (!p?.item) break;
  const tagged = p.item.choices
    .map((c, i) => ({ c, i }))
    .filter(({ c }) => (c.tags ?? []).includes(belief));
  const choice = tagged.length ? tagged[0].i : p.item.correctIndex;
  console.log(`\nQ: ${p.item.promptText}  [gain ${p.gain.toFixed(2)}, skill ${p.item.skill}]`);
  console.log(
    "   choices:",
    p.item.choices
      .map((c, i) => `${i}:${c.text}${c.tags?.length ? " <" + c.tags.join(",") + ">" : ""}`)
      .join(" | "),
  );
  console.log("   student picks:", p.item.choices[choice].text);
  const r = answerProbe(s, { item: p.item }, choice, 65);
  console.log("   agent:", r.line);
  console.log(
    "   posterior:",
    s.hypotheses.map((h, i) => `${h.id}:${(s.posterior[i] * 100).toFixed(0)}%`).join(" "),
  );
}
console.log(
  "\nVERDICT",
  JSON.stringify(
    { id: s.verdict?.misconception?.id, p: s.verdict?.probability, root: s.verdict?.rootCause, probes: s.probes.length },
    null,
    1,
  ),
);
void rng;
