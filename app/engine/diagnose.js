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
  shouldStop,
  topHypothesis,
} from "./belief.js";

const MAX_PROBES = 5;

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
  };
}

function candidateItems(session) {
  const chain = prereqChain(session.skillId);
  const rng = makeRng(`${session.seedBase}:candidates`);
  const out = [];
  for (const skill of chain) {
    for (const tpl of templatesForSkill(skill.id)) {
      for (let v = 0; v < 2; v += 1) {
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

  const scored = candidates.map((item) => ({
    item,
    gain: expectedInformationGain(item, session.hypotheses, session.posterior),
  }));

  // The first question should stay on the topic the student actually got
  // wrong; later the agent may step back to a prerequisite.
  const pool =
    session.probes.length === 0 ? scored.filter((s) => !s.item.fromPrereq) : scored;
  const usable = pool.length ? pool : scored;

  usable.sort((a, b) => b.gain - a.gain);
  const best = usable[0];
  // A question that teaches us nothing is not a question worth asking.
  if (!best || best.gain < 0.02) return null;
  return { item: best.item, gain: best.gain, considered: candidates.length };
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

  const line = reflection(session, entry, before, result.posterior);
  const done = shouldStop(session.posterior, session.probes.length, session.maxProbes);
  if (done) {
    session.finished = true;
    session.verdict = buildVerdict(session);
  }
  return { session, line, finished: done };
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
