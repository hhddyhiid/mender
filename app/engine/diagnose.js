// The diagnostic agent.
//
// loop: pick the question that divides the remaining hypotheses the most →
// read the answer (and confidence) → update beliefs → reflect in one sentence →
// stop when confident enough. It can walk *backwards* along the prerequisite
// graph, which is how it finds a cause three topics behind the visible mistake.

import { makeRng } from "./rng.js";
import {
  getMisconception,
  getSkill,
  hypothesesFor,
  prereqChain,
  misconceptionsOf,
} from "./curriculum.js";
import { templatesForSkill } from "./templates.js";
import {
  NONE,
  entropy,
  expectedInformationGain,
  normalize,
  observe,
  ranked,
  topHypothesis,
} from "./belief.js";

const MAX_PROBES = 5;

// Two ways a belief can be missed. First, a question earns extra credit when
// it is one of the few ways left to test a belief that still has real
// probability: pure information gain is greedy about the *average* hypothesis
// and can keep asking comfortable questions while a rare cause sits untested.
// Second, and stricter: while such a belief exists, only questions that can
// show it are eligible, so the agent cannot conclude "just a slip" without
// ever giving the cause a chance.
const UNTESTED_FLOOR = 0.05;
const COVERAGE_WEIGHT = 0.5;

export function createSession({ skillId, hint = null, seed = Date.now(), maxProbes = MAX_PROBES } = {}) {
  const skill = getSkill(skillId);
  if (!skill) throw new Error(`unknown skill ${skillId}`);
  const hypotheses = hypothesesFor(skillId);
  // A mistake the student already showed us is evidence before the first
  // question. Boost that belief, but never to certainty.
  let prior = hypotheses.map((h) => (h.id === NONE ? 1.4 : 1));
  if (hint) {
    prior = prior.map((p, i) => (hypotheses[i].id === hint ? p * 4 : p));
  }
  prior = normalize(prior);

  return {
    id: `dx_${seed}`,
    skillId,
    hypotheses,
    prior,
    posterior: prior,
    asked: [],
    probes: [],
    seedBase: seed,
    maxProbes,
    finished: false,
    verdict: null,
    // Which beliefs have had a question where they could have shown themselves.
    tested: {},
  };
}

function candidateItems(session) {
  const chain = prereqChain(session.skillId);
  const rng = makeRng(`${session.seedBase}:candidates`);
  const out = [];
  for (const skill of chain) {
    for (const tpl of templatesForSkill(skill.id)) {
      for (let v = 0; v < 3; v += 1) {
        const seed = `${session.seedBase}:${tpl.id}:${v}:${session.probes.length}`;
        try {
          const item = tpl.build(makeRng(seed));
          item.seed = seed;
          item.instanceId = seed;
          item.templateId = tpl.id;
          item.skill = skill.id;
          item.fromPrereq = skill.id !== session.skillId;
          out.push(item);
        } catch {
          // A template can refuse a particular draw (e.g. two fractions too
          // close to compare); just skip it.
        }
      }
    }
  }
  void rng;
  return out;
}

function alreadyAsked(session, item) {
  return session.probes.some(
    (p) => p.item.promptText === item.promptText || p.item.instanceId === item.instanceId,
  );
}

/**
 * Choose the next question.
 * @returns {{item: object, gain: number} | null}
 */
export function nextProbe(session) {
  if (session.finished) return null;
  const candidates = candidateItems(session).filter((c) => !alreadyAsked(session, c));
  if (!candidates.length) return null;

  const scored = candidates.map((item) => {
    const gain = expectedInformationGain(item, session.hypotheses, session.posterior);
    const uncovered = uncoveredMass(session, item);
    // The coverage bonus only applies while "no stable belief" is the leading
    // explanation: that is where an untested cause would change the answer.
    const leaderIsNone = ranked(session.hypotheses, session.posterior)[0]?.id === NONE;
    const score = gain + (leaderIsNone ? COVERAGE_WEIGHT * uncovered : 0);
    return { item, gain, uncovered, score, leaderIsNone };
  });

  // The first question should stay on the topic the student actually got
  // wrong; later the agent may step back to a prerequisite.
  const firstPool =
    session.probes.length === 0 ? scored.filter((s) => !s.item.fromPrereq) : scored;
  const ownPool = firstPool.length ? firstPool : scored;

  // Coverage, the honest half of a diagnosis. "Nothing stable" is a claim about
  // absence, so it cannot be concluded while a belief with real probability has
  // never faced a question that could have shown it. While that is the case the
  // agent tests the most probable untested cause first, then returns to
  // information gain. Pure gain alone will happily ask three comfortable
  // questions and miss the one question that would have caught the cause.
  let usable = ownPool;
  let target = null;
  if (scored[0]?.leaderIsNone) {
    const untested = session.hypotheses
      .map((hypothesis, index) => ({ hypothesis, probability: session.posterior[index] }))
      .filter(
        ({ hypothesis, probability }) =>
          hypothesis.id !== NONE &&
          !session.tested[hypothesis.id] &&
          probability >= UNTESTED_FLOOR,
      )
      .sort((a, b) => b.probability - a.probability);
    if (untested.length) {
      target = untested[0].hypothesis.id;
      const covering = ownPool.filter((s) => distinguishable(s.item).has(target));
      if (covering.length) usable = covering;
      else target = null;
    }
  }

  usable.sort((a, b) => b.score - a.score);
  const best = usable[0];
  // A question that teaches us nothing is not a question worth asking.
  if (!best || (best.gain < 0.02 && best.uncovered < 0.05)) return null;
  const rankedByGain = usable.slice().sort((a, b) => b.gain - a.gain).slice(0, 3);
  return {
    item: best.item,
    gain: best.gain,
    score: best.score,
    uncovered: best.uncovered,
    target,
    considered: candidates.length,
    alternatives: rankedByGain.map((s) => ({
      prompt: s.item.promptText,
      skill: s.item.skill,
      gain: s.gain,
      uncovered: s.uncovered,
      score: s.score,
    })),
  };
}

/** Beliefs an item can actually show: the ones some wrong option is tagged with. */
export function distinguishable(item) {
  const ids = new Set();
  for (const choice of item.choices ?? []) {
    for (const tag of choice.tags ?? []) ids.add(tag);
  }
  return ids;
}

/** Beliefs that still carry probability and have never been put to a test. */
export function untestedBeliefs(session) {
  const ids = new Set();
  session.hypotheses.forEach((hypothesis, index) => {
    if (hypothesis.id === NONE || session.tested[hypothesis.id]) return;
    if (session.posterior[index] >= UNTESTED_FLOOR) ids.add(hypothesis.id);
  });
  return ids;
}

/** Probability mass sitting on beliefs this question has not yet tested. */
function uncoveredMass(session, item) {
  let mass = 0;
  const ids = distinguishable(item);
  session.hypotheses.forEach((hypothesis, index) => {
    if (hypothesis.id === NONE || session.tested[hypothesis.id]) return;
    if (!ids.has(hypothesis.id)) return;
    const p = session.posterior[index];
    if (p >= UNTESTED_FLOOR) mass += p;
  });
  return mass;
}

function reflection(session, probe, before, after) {
  const chosen = probe.item.choices[probe.choiceIndex];
  const tags = Array.isArray(chosen.tags) ? chosen.tags : [];
  const beforeRank = ranked(session.hypotheses, before);
  const afterRank = ranked(session.hypotheses, after);
  const leader = afterRank[0];
  const previousLeader = beforeRank[0];

  if (tags.length) {
    const named = getMisconception(tags[0]);
    if (named && leader.id === tags[0]) {
      return `That is the fingerprint of “${named.name.toLowerCase()}”. It is now the leading explanation at ${Math.round(leader.probability * 100)}%.`;
    }
    if (named && leader.id === NONE) {
      return `A wrong answer for that reason, but the rest of your answers do not support it as a habit. Holding this as a possible slip.`;
    }
    return `That points at “${named ? named.name.toLowerCase() : "one cause"}”, but it is not enough on its own — ${Math.round(leader.probability * 100)}% still sits with ${leader.kind === NONE ? "a one-off slip" : `“${leader.label.toLowerCase()}”`}.`;
  }

  if (probe.choiceIndex === probe.item.correctIndex) {
    if (previousLeader && leader.id === previousLeader.id) {
      return `Correct — that is consistent with ${leader.kind === NONE ? "no fixed misconception" : `“${leader.label.toLowerCase()}”`}, which I am still holding at ${Math.round(leader.probability * 100)}%.`;
    }
    return `Correct. That weakens “${previousLeader.label.toLowerCase()}” and lifts ${leader.kind === NONE ? "the chance this was a slip" : `“${leader.label.toLowerCase()}”`} to ${Math.round(leader.probability * 100)}%.`;
  }

  return `Noted. ${leader.kind === NONE ? "Nothing stable is forming yet" : `“${leader.label.toLowerCase()}” is at ${Math.round(leader.probability * 100)}%`} — I need one more probe.`;
}

/**
 * Record an answer. Returns the updated session (mutated in place) plus the
 * line the agent says next.
 */
export function answerProbe(session, probe, choiceIndex, confidence = 60) {
  const before = session.posterior.slice();
  const result = observe(session.hypotheses, session.posterior, probe.item, choiceIndex);
  session.posterior = result.posterior;

  const entry = {
    item: probe.item,
    choiceIndex,
    confidence,
    correct: choiceIndex === probe.item.correctIndex,
    before,
    after: result.posterior.slice(),
    gain: entropy(before) - entropy(result.posterior),
    at: probe.at ?? null,
  };
  session.probes.push(entry);

  // This question gave every belief it can show a chance to show itself.
  for (const id of distinguishable(probe.item)) session.tested[id] = true;

  const line = reflection(session, entry, before, result.posterior);
  const done = enoughEvidence(session);
  if (done) {
    session.finished = true;
    session.verdict = buildVerdict(session);
  }
  return { session, line, finished: done };
}

export function enoughEvidence(session) {
  const probes = session.probes.length;
  if (probes >= session.maxProbes) return true;
  if (probes < 2) return false;
  const [leader, runnerUp] = ranked(session.hypotheses, session.posterior);

  // A named cause must have had a question that could have confirmed it.
  if (leader && leader.id !== NONE && !session.tested[leader.id]) return false;

  // "Just a slip" is a claim about absence. It is only honest once every
  // belief that still carries mass has been put to a question that could
  // have shown it.
  if (leader && leader.id === NONE) {
    const untested = session.hypotheses.some((hypothesis, index) => {
      if (hypothesis.id === NONE || session.tested[hypothesis.id]) return false;
      return session.posterior[index] >= 0.04;
    });
    if (untested) return false;
  }

  if (leader && leader.probability >= 0.82) return true;
  if (runnerUp && leader.probability >= 0.7 && leader.probability - runnerUp.probability >= 0.45) return true;
  if (entropy(session.posterior) <= 0.45 && probes >= 3) return true;
  return false;
}

function confidenceLabel(p) {
  if (p >= 0.8) return "high";
  if (p >= 0.6) return "moderate";
  return "low";
}

export function buildVerdict(session) {
  const ranking = ranked(session.hypotheses, session.posterior);
  const top = ranking[0];
  const second = ranking[1] ?? null;
  const winner = top.id === NONE ? null : getMisconception(top.id);
  const skill = winner ? getSkill(winner.skill) : getSkill(session.skillId);

  let rootCause = null;
  if (winner && winner.skill !== session.skillId) {
    const chain = prereqChain(session.skillId).map((s) => s.id);
    rootCause = {
      headline: `The belief lives in ${skill.name.toLowerCase()}, a prerequisite of ${getSkill(session.skillId).name.toLowerCase()}.`,
      chain,
      skillId: winner.skill,
    };
  }

  return {
    hypothesis: top,
    runnerUp: second,
    misconception: winner,
    skillId: skill.id,
    confidence: confidenceLabel(top.probability),
    probability: top.probability,
    entropy: entropy(session.posterior),
    probes: session.probes.length,
    rootCause,
    isSlip: !winner,
    alternatives: ranking.slice(1, 3),
    evidence: session.probes.map((p) => ({
      question: p.item.promptText,
      answer: p.item.choices[p.choiceIndex].text,
      correct: p.correct,
      confidence: p.confidence,
      tags: Array.isArray(p.item.choices[p.choiceIndex].tags)
        ? p.item.choices[p.choiceIndex].tags
        : [],
      gain: p.gain,
    })),
  };
}

/** Why this particular question? A short, honest explanation for the UI. */
export function probeReason(session, probe) {
  if (probe.item.skill !== session.skillId) {
    const skill = getSkill(probe.item.skill);
    return `Stepping back to ${skill.name.toLowerCase()} — I suspect a belief from there is doing the damage.`;
  }
  const ranking = ranked(session.hypotheses, session.posterior);
  if (ranking.length < 2) return "One more check before I name the cause.";
  const name = (h) => (h.id === NONE ? "a one-off slip" : `“${h.label.toLowerCase()}”`);
  return `This is the question that best separates ${name(ranking[0])} from ${name(ranking[1])}.`;
}

/** A target list for practice after the verdict. */
export function targetsFromVerdict(verdict, session) {
  const targets = [];
  const own = session.skillId;
  if (verdict.misconception) {
    targets.push({ skillId: verdict.misconception.skill, misconceptionId: verdict.misconception.id });
  }
  if (!targets.some((t) => t.skillId === own)) targets.push({ skillId: own });
  for (const alt of verdict.alternatives) {
    if (alt.id === NONE) continue;
    if (targets.some((t) => t.misconceptionId === alt.id)) continue;
    targets.push({ skillId: getMisconception(alt.id).skill, misconceptionId: alt.id });
  }
  return targets;
}

export { MAX_PROBES, misconceptionsOf };
