// Belief state: what the agent thinks is causing the mistake, and how much a
// question would narrow it down.
//
// This is a real (if small) Bayesian diagnosis loop. Each option of an item is
// tagged with the misconception that would make a student choose it; an answer
// updates the posterior over hypotheses. The agent then asks the question with
// the highest expected information gain, which is why the conversation can look
// Socratic without a language model behind it.

export const NONE = "none";

const HYPOTHESIS_LIKELIHOOD = {
  noneCorrect: 0.78,
  noneTagged: 0.07,
  noneUntagged: 0.11,
  match: 0.62,
  correctUnderBelief: 0.08,
  otherTag: 0.05,
  untaggedUnderBelief: 0.12,
};

export function tagsOf(choice) {
  return Array.isArray(choice.tags) ? choice.tags : [];
}

/** P(choice | hypothesis) before normalisation over the choices. */
function rawLikelihood(choice, correctIndex, hypothesisId, index) {
  const tags = tagsOf(choice);
  if (hypothesisId === NONE) {
    if (index === correctIndex) return HYPOTHESIS_LIKELIHOOD.noneCorrect;
    if (tags.length) return HYPOTHESIS_LIKELIHOOD.noneTagged;
    return HYPOTHESIS_LIKELIHOOD.noneUntagged;
  }
  if (tags.includes(hypothesisId)) return HYPOTHESIS_LIKELIHOOD.match;
  if (index === correctIndex) return HYPOTHESIS_LIKELIHOOD.correctUnderBelief;
  if (tags.length) return HYPOTHESIS_LIKELIHOOD.otherTag;
  return HYPOTHESIS_LIKELIHOOD.untaggedUnderBelief;
}

/** P(choice | hypothesis), normalised across the item's choices. */
export function likelihoods(item, hypothesisId) {
  // An item that offers no option this belief would produce tells us nothing
  // about the belief: the student holding it answers it like anyone else. The
  // likelihood for such an item is the no-belief profile. Without this, every
  // unrelated correct answer would count as evidence against a belief that was
  // never on the table, and a diagnosis would decay simply by asking.
  const expresses =
    hypothesisId !== NONE && item.choices.some((c) => tagsOf(c).includes(hypothesisId));
  const profile = expresses ? hypothesisId : NONE;
  const raw = item.choices.map((c, i) => rawLikelihood(c, item.correctIndex, profile, i));
  const total = raw.reduce((a, b) => a + b, 0);
  return raw.map((v) => v / total);
}

export function normalize(weights) {
  const total = weights.reduce((a, b) => a + b, 0);
  if (!Number.isFinite(total) || total <= 0) {
    return weights.map(() => 1 / weights.length);
  }
  return weights.map((w) => w / total);
}

export function uniformPrior(hypotheses) {
  return hypotheses.map(() => 1 / hypotheses.length);
}

/**
 * Posterior after seeing `choiceIndex`.
 * @returns {{prior:number[], posterior:number[], likelihood:number[]}}
 */
export function observe(hypotheses, prior, item, choiceIndex) {
  const lh = hypotheses.map((h) => likelihoods(item, h.id)[choiceIndex]);
  const unnormalised = prior.map((p, i) => p * lh[i]);
  return { prior, posterior: normalize(unnormalised), likelihood: lh };
}

export function entropy(posterior) {
  return posterior.reduce(
    (sum, p) => (p > 0 ? sum - p * Math.log2(p) : sum),
    0,
  );
}

/** Every option's probability under the current mixture. */
export function predictive(item, hypotheses, posterior) {
  const perHypothesis = hypotheses.map((h) => likelihoods(item, h.id));
  return item.choices.map((_, i) =>
    posterior.reduce((sum, p, h) => sum + p * perHypothesis[h][i], 0),
  );
}

/**
 * Expected reduction in uncertainty (bits) from asking this item.
 * This is the agent's whole policy: ask what divides the possibilities most.
 */
export function expectedInformationGain(item, hypotheses, posterior) {
  const before = entropy(posterior);
  const mix = predictive(item, hypotheses, posterior);
  let after = 0;
  for (let choice = 0; choice < item.choices.length; choice += 1) {
    if (mix[choice] < 1e-9) continue;
    const lh = hypotheses.map((h) => likelihoods(item, h.id)[choice]);
    const post = normalize(posterior.map((p, i) => p * lh[i]));
    after += mix[choice] * entropy(post);
  }
  return Math.max(0, before - after);
}

export function topHypothesis(hypotheses, posterior) {
  let best = 0;
  for (let i = 1; i < posterior.length; i += 1) {
    if (posterior[i] > posterior[best]) best = i;
  }
  return { index: best, hypothesis: hypotheses[best], probability: posterior[best] };
}

export function ranked(hypotheses, posterior) {
  return hypotheses
    .map((h, i) => ({ ...h, probability: posterior[i] }))
    .sort((a, b) => b.probability - a.probability);
}

/**
 * Has the agent learned enough to stop?
 * High confidence, low entropy, or an exhausted budget.
 */
export function shouldStop(posterior, probesAsked, maxProbes) {
  if (probesAsked >= maxProbes) return true;
  const top = Math.max(...posterior);
  if (top >= 0.82 && probesAsked >= 2) return true;
  if (entropy(posterior) <= 0.45 && probesAsked >= 3) return true;
  return false;
}
