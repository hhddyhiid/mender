// The planner.
//
// Mender does not show a course. It shows what is worth retrieving today, with
// a reason for each card: a diagnosis that needs follow-up, a prerequisite that
// is quietly blocking three other topics, or a memory that is about to fade.

import { SKILLS, getSkill } from "./curriculum.js";
import { currentMastery, masteryOf, nextReviewAt, retention } from "./mastery.js";

const DAY = 86400000;

export function skillPriority(state, skillId, now = Date.now()) {
  const st = state.skills[skillId];
  const skill = getSkill(skillId);
  const mastery = st ? masteryOf(st) : 0.35;
  const current = st ? currentMastery(st, now) : 0;
  const ret = st && st.n ? retention(st, now) : 0;
  const dueAt = st ? nextReviewAt(st) : null;
  const overdueDays = dueAt ? (now - dueAt) / DAY : 0;

  let urgency = 0;
  if (!st || st.n === 0) {
    const parents = skill.prereqs.map((p) => state.skills[p]);
    const ready = parents.every((p) => (p ? masteryOf(p) : 0) >= 0.55);
    urgency = ready ? 0.32 : 0.12;
  } else {
    urgency = (1 - current) * 0.7 + Math.max(0, overdueDays) * 0.12 + (1 - ret) * 0.25;
  }

  // A skill that is a prerequisite for a weak, attempted topic is worth more
  // than its own score suggests.
  const blockedChildren = SKILLS.filter(
    (s) => s.prereqs.includes(skillId) && state.skills[s.id]?.n > 0 && masteryOf(state.skills[s.id]) < 0.55,
  );
  urgency += blockedChildren.length * 0.18;

  const diagnosedToday = state.sessions.some(
    (s) => s.skillId === skillId && now - s.t < DAY && s.probability >= 0.6,
  );
  if (diagnosedToday) urgency += 0.5;

  return {
    skillId,
    skill,
    mastery,
    current,
    retention: ret,
    dueAt,
    overdueDays,
    blockedChildren,
    diagnosedToday,
    urgency,
  };
}

export function reasonFor(entry, state) {
  if (entry.diagnosedToday) return "Your diagnosis today landed here.";
  if (entry.blockedChildren.length) {
    const child = entry.blockedChildren[0];
    return `It is the blocker under ${child.name.toLowerCase()}.`;
  }
  if (entry.retention > 0 && entry.retention < 0.6) {
    return `Retention has decayed to ${Math.round(entry.retention * 100)}%. Rescuing it costs one minute now.`;
  }
  if (!state.skills[entry.skillId]?.n && entry.urgency >= 0.32) {
    return "New topic — the prerequisites are solid enough to start.";
  }
  if (entry.overdueDays > 1) return `${Math.round(entry.overdueDays)} days past its review date.`;
  return "Keeping the memory warm.";
}

export function buildToday(state, now = Date.now(), limit = 6) {
  const entries = SKILLS.map((s) => skillPriority(state, s.id, now)).sort((a, b) => b.urgency - a.urgency);
  const cards = [];
  let budget = limit;
  for (const entry of entries) {
    if (budget <= 0) break;
    if (entry.urgency < 0.18) continue;
    const doneToday = state.answers.filter(
      (a) => a.skillId === entry.skillId && now - a.t < DAY,
    ).length;
    const count = Math.min(budget, Math.max(1, entry.urgency > 0.6 ? 3 : 2));
    if (doneToday >= 3 && entry.urgency < 0.8) continue;
    cards.push({
      ...entry,
      count,
      done: doneToday,
      reason: reasonFor(entry, state),
    });
    budget -= count;
  }
  if (!cards.length) {
    const fallback = entries[0];
    cards.push({ ...fallback, count: 2, done: 0, reason: "A short maintenance set keeps the graph stable." });
  }
  return { cards, total: cards.reduce((s, c) => s + c.count, 0), minutes: Math.max(2, Math.round(cards.reduce((s, c) => s + c.count, 0) * 0.6)) };
}

/** Skills grouped by domain, in prerequisite order, for the map view. */
export function skillMap(state, now = Date.now()) {
  return SKILLS.map((skill) => {
    const st = state.skills[skill.id];
    return {
      ...skill,
      seen: Boolean(st?.n),
      mastery: st ? masteryOf(st) : null,
      current: st ? currentMastery(st, now) : null,
      retention: st ? retention(st, now) : null,
      attempts: st?.n ?? 0,
      dueAt: st ? nextReviewAt(st) : null,
    };
  });
}

export function upcoming(state, now = Date.now()) {
  return SKILLS.map((skill) => {
    const st = state.skills[skill.id];
    if (!st?.n) return null;
    const due = nextReviewAt(st);
    return {
      skillId: skill.id,
      name: skill.name,
      dueIn: (due - now) / DAY,
      mastery: masteryOf(st),
      retention: retention(st, now),
    };
  })
    .filter(Boolean)
    .sort((a, b) => a.dueIn - b.dueIn);
}
