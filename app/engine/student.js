// A simulated student, shared by the app and the test suite.
//
// Why this exists: the headline claim is "the agent recovers the cause of a
// mistake", and a claim like that is only worth what it can be run against.
// A simulated student holds exactly one named misconception: whenever an item
// offers the option that belief would produce, the student takes it; otherwise
// the belief does not apply and the student answers correctly most of the time
// (the rest is guesswork). That gives the agent a known ground truth for every
// belief in the curriculum, and it is the same code the browser benchmark runs.

import { createSession, nextProbe, answerProbe, probeReason } from "./diagnose.js";
import { makeRng } from "./rng.js";
import { MISCONCEPTIONS, getSkill } from "./curriculum.js";

export const DEFAULT_SETTINGS = {
  confidence: 70,
  // When the belief does not apply to an item, the chance the student still
  // answers it correctly. Below 1 on purpose: real students are noisy.
  correctWhenSilent: 0.75,
  maxProbes: 5,
};

// The headline number shown on the home page and in the README. It is the
// output of benchmark({seeds: 8}) *today*; the test suite recomputes the same
// run and fails if this snapshot no longer matches, so the copy cannot drift
// away from the engine.
export const BENCHMARK_SNAPSHOT = {
  seeds: 8,
  tests: 144,
  hits: 143,
  rate: 143 / 144,
  meanProbes: 2.12,
  perfect: 17,
};

function choiceFor(item, beliefId, rng, settings) {
  const tagged = [];
  item.choices.forEach((choice, index) => {
    if ((choice.tags ?? []).includes(beliefId)) tagged.push(index);
  });
  if (tagged.length) return { index: tagged[0], byBelief: true };
  if (rng.next() < settings.correctWhenSilent) return { index: item.correctIndex, byBelief: false };
  let pick = rng.int(0, item.choices.length - 1);
  if (pick === item.correctIndex) pick = (pick + 1) % item.choices.length;
  return { index: pick, byBelief: false };
}

/**
 * Run one full diagnosis against a student who holds `beliefId`.
 * @returns {{session: object, identified: boolean, probes: number,
 *   probability: number, predicted: string|null, trace: object[]}}
 */
export function simulateDiagnosis({
  skillId,
  beliefId,
  seed = `${skillId}:${beliefId}`,
  settings = DEFAULT_SETTINGS,
} = {}) {
  const session = createSession({
    skillId,
    seed,
    maxProbes: settings.maxProbes ?? DEFAULT_SETTINGS.maxProbes,
  });
  const rng = makeRng(`student:${seed}`);
  const trace = [];
  let guard = 0;
  while (!session.finished && guard < 10) {
    guard += 1;
    const probe = nextProbe(session);
    if (!probe?.item) break;
    const item = probe.item;
    const pick = choiceFor(item, beliefId, rng, settings);
    const reason = probeReason(session, probe);
    const result = answerProbe(session, { item }, pick.index, settings.confidence);
    trace.push({
      item,
      choiceIndex: pick.index,
      byBelief: pick.byBelief,
      correct: pick.index === item.correctIndex,
      line: result.line,
      reason,
      target: probe.target ?? null,
      gain: probe.gain,
      score: probe.score,
      posterior: session.posterior.slice(),
      entropy: session.verdict?.entropy,
    });
  }
  const predicted = session.verdict?.misconception?.id ?? null;
  return {
    session,
    identified: predicted === beliefId,
    predicted,
    probes: session.probes.length,
    probability: session.verdict?.probability ?? 0,
    confidence: session.verdict?.confidence ?? "low",
    trace,
  };
}

/** Every misconception run against its own skill, `seeds` students each. */
export function benchmark({ seeds = 8, misconceptions = MISCONCEPTIONS } = {}) {
  const rows = misconceptions.map((m) => {
    const runs = [];
    for (let s = 0; s < seeds; s += 1) {
      runs.push(simulateDiagnosis({ skillId: m.skill, beliefId: m.id, seed: `bench:${m.skill}:${m.id}:${s}` }));
    }
    const hits = runs.filter((r) => r.identified).length;
    return {
      id: m.id,
      skill: m.skill,
      skillName: getSkill(m.skill).name,
      name: m.name,
      runs: runs.length,
      hits,
      rate: hits / runs.length,
      meanProbes: runs.reduce((sum, r) => sum + r.probes, 0) / runs.length,
      meanProbability: runs.reduce((sum, r) => sum + r.probability, 0) / runs.length,
    };
  });
  const tests = rows.reduce((sum, r) => sum + r.runs, 0);
  const hits = rows.reduce((sum, r) => sum + r.hits, 0);
  return {
    rows,
    tests,
    hits,
    rate: tests ? hits / tests : 0,
    meanProbes: tests ? rows.reduce((sum, r) => sum + r.meanProbes * r.runs, 0) / tests : 0,
    worst: rows.slice().sort((a, b) => a.rate - b.rate)[0] ?? null,
    perfect: rows.filter((r) => r.rate === 1).length,
    seeds,
  };
}
