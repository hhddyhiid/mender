// Skill estimation.
//
// A single ability number per skill, kept in logit space, updated like a tiny
// Elo rating: an unexpectedly correct answer moves it up, an unexpectedly wrong
// one moves it down, and the amount of movement shrinks as evidence piles up.
// Retention is a forgetting curve on top: mastery is what the student showed,
// retention is what is left of it today.

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const sigmoid = (x) => 1 / (1 + Math.exp(-x));

export function blankSkillState() {
  return {
    theta: 0,
    n: 0,
    correct: 0,
    lastSeen: null,
    stability: 1.5,
    history: [],
  };
}

export function predictCorrect(state, difficulty = 0.4) {
  return sigmoid(state.theta - difficulty);
}

export function masteryOf(state) {
  return sigmoid(state.theta);
}

export function confidenceOf(state) {
  return 1 - Math.exp(-state.n / 4);
}

/** Update a skill state with one answer. Returns a new state. */
export function applyAnswer(state, { correct, difficulty = 0.4, at = Date.now() }) {
  const p = predictCorrect(state, difficulty);
  const k = 0.5 * (1 - Math.min(0.75, state.n / 24)) + 0.12;
  const theta = clamp(state.theta + k * ((correct ? 1 : 0) - p), -2.4, 2.4);

  const stability = correct
    ? clamp(state.stability * 1.9 + 0.8, 1, 60)
    : clamp(state.stability * 0.5, 0.6, 30);

  const next = {
    ...state,
    theta,
    n: state.n + 1,
    correct: state.correct + (correct ? 1 : 0),
    lastSeen: at,
    stability,
    history: [...state.history, { t: at, theta }].slice(-120),
  };
  return next;
}

/** Fraction of the learned mastery still available after time has passed. */
export function retention(state, now = Date.now()) {
  if (!state.lastSeen || state.n === 0) return 0;
  const days = Math.max(0, (now - state.lastSeen) / 86400000);
  return Math.pow(0.5, days / Math.max(0.5, state.stability));
}

/** What the student can probably still do right now. */
export function currentMastery(state, now = Date.now()) {
  if (state.n === 0) return 0.35;
  const raw = masteryOf(state);
  const r = retention(state, now);
  return 0.5 * raw + 0.5 * raw * r;
}

export function nextReviewAt(state) {
  if (!state.lastSeen || state.n === 0) return null;
  return state.lastSeen + state.stability * 86400000;
}

/** Expected success probability on a fresh item of this difficulty today. */
export function readiness(state, difficulty, now = Date.now()) {
  const r = retention(state, now);
  const p = predictCorrect(state, difficulty);
  // Blend with the chance the knowledge is gone entirely.
  return p * (0.35 + 0.65 * r);
}

export { sigmoid };
