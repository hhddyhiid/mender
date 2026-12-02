// Client-side state. Everything the student does lives here and in
// localStorage; there is no account, no server, and no upload.

import { SKILLS, getSkill, getMisconception } from "./curriculum.js";
import { applyAnswer, blankSkillState } from "./mastery.js";

export const STORAGE_KEY = "mender.state.v1";
export const SCHEMA_VERSION = 1;

export function blankState(now = Date.now()) {
  return {
    version: SCHEMA_VERSION,
    createdAt: now,
    skills: {},
    misconceptions: {},
    answers: [],
    sessions: [],
    settings: { reducedMotion: false },
  };
}

export function skillState(state, skillId) {
  return state.skills[skillId] ?? blankSkillState();
}

export function recordAnswer(state, { skillId, item, choiceIndex, confidence = 60, at = Date.now(), source = "practice" }) {
  const correct = choiceIndex === item.correctIndex;
  const prev = skillState(state, skillId);
  const nextSkill = applyAnswer(prev, {
    correct,
    difficulty: item.difficulty ?? 0.4,
    at,
  });
  const entry = {
    t: at,
    skillId,
    templateId: item.templateId ?? item.id ?? null,
    prompt: item.promptText ?? null,
    correct,
    confidence,
    difficulty: item.difficulty ?? 0.4,
    source,
    tags: Array.isArray(item.choices?.[choiceIndex]?.tags)
      ? item.choices[choiceIndex].tags
      : [],
  };

  const misconceptions = { ...state.misconceptions };
  for (const tag of entry.tags) {
    const m = getMisconception(tag);
    if (!m) continue;
    const cur = misconceptions[tag] ?? { hits: 0, lastSeen: null, confirmed: false };
    misconceptions[tag] = { ...cur, hits: cur.hits + 1, lastSeen: at };
  }

  return {
    ...state,
    skills: { ...state.skills, [skillId]: nextSkill },
    answers: [...state.answers, entry].slice(-600),
    misconceptions,
  };
}

export function recordSession(state, { skillId, verdict, at = Date.now(), probes = [] }) {
  const misconceptions = { ...state.misconceptions };
  if (verdict?.misconception) {
    const id = verdict.misconception.id;
    const cur = misconceptions[id] ?? { hits: 0, lastSeen: null, confirmed: false };
    misconceptions[id] = { ...cur, confirmed: true, lastSeen: at };
  }
  return {
    ...state,
    misconceptions,
    sessions: [
      ...state.sessions,
      {
        t: at,
        skillId,
        probability: verdict?.probability ?? 0,
        misconceptionId: verdict?.misconception?.id ?? null,
        isSlip: Boolean(verdict?.isSlip),
        probes: probes.length,
      },
    ].slice(-120),
  };
}

export function answeredToday(state, now = Date.now()) {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  return state.answers.filter((a) => a.t >= start.getTime()).length;
}

export function streakDays(state, now = Date.now()) {
  const days = new Set(state.answers.map((a) => new Date(a.t).toDateString()));
  let streak = 0;
  const cursor = new Date(now);
  for (;;) {
    if (days.has(cursor.toDateString())) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    } else if (streak === 0) {
      // today may not have answers yet; a streak survives until yesterday
      cursor.setDate(cursor.getDate() - 1);
      if (days.has(cursor.toDateString())) {
        streak += 1;
        cursor.setDate(cursor.getDate() - 1);
      } else break;
    } else break;
  }
  return streak;
}

/** Brier score and reliability buckets over confidence. */
export function calibration(state) {
  const answers = state.answers.filter((a) => Number.isFinite(a.confidence));
  if (!answers.length) {
    return { n: 0, brier: null, buckets: [] };
  }
  const brier =
    answers.reduce((sum, a) => {
      const c = a.confidence / 100;
      return sum + (c - (a.correct ? 1 : 0)) ** 2;
    }, 0) / answers.length;

  const buckets = [0, 20, 40, 60, 80].map((lo) => {
    const hi = lo + 20;
    const inBucket = answers.filter((a) => a.confidence >= lo && (hi === 100 ? a.confidence <= 100 : a.confidence < hi));
    return {
      lo,
      hi,
      n: inBucket.length,
      predicted: inBucket.length
        ? inBucket.reduce((s, a) => s + a.confidence / 100, 0) / inBucket.length
        : null,
      actual: inBucket.length
        ? inBucket.filter((a) => a.correct).length / inBucket.length
        : null,
    };
  });
  return { n: answers.length, brier, buckets };
}

export function exportState(state) {
  return JSON.stringify(
    {
      app: "Mender",
      exportedAt: new Date().toISOString(),
      state,
    },
    null,
    2,
  );
}

export function importState(json) {
  const parsed = typeof json === "string" ? JSON.parse(json) : json;
  const state = parsed.state ?? parsed;
  if (!state || state.version !== SCHEMA_VERSION) {
    throw new Error("This file was not written by this version of Mender.");
  }
  // Keep only known skills, so an older export stays loadable.
  const skills = {};
  for (const s of SKILLS) {
    if (state.skills?.[s.id]) skills[s.id] = state.skills[s.id];
  }
  return {
    ...blankState(),
    ...state,
    skills,
    answers: Array.isArray(state.answers) ? state.answers : [],
    sessions: Array.isArray(state.sessions) ? state.sessions : [],
    misconceptions: state.misconceptions ?? {},
  };
}

export function loadState(storage) {
  try {
    const raw = storage?.getItem(STORAGE_KEY);
    if (!raw) return blankState();
    return importState(raw);
  } catch {
    return blankState();
  }
}

export function saveState(storage, state) {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export { getSkill };
