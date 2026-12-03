// The report is the part a student keeps and a teacher reads, so it is tested
// like a document: it must carry the cause, the evidence and the repair, and it
// must not invent anything the session does not contain.

import test from "node:test";
import assert from "node:assert/strict";

import { simulateDiagnosis } from "../app/engine/student.js";
import { buildReport, reportFilename } from "../app/engine/report.js";
import { blankState, recordSession } from "../app/engine/state.js";
import { getMisconception } from "../app/engine/curriculum.js";

const run = simulateDiagnosis({
  skillId: "frac.add",
  beliefId: "m.equiv.one-part",
  seed: "demo:frac.add:m.equiv.one-part:0",
});

test("a report carries the belief, the evidence and the repair", () => {
  let state = blankState();
  state = recordSession(state, {
    skillId: "frac.add",
    verdict: run.session.verdict,
    probes: run.session.probes,
  });
  const text = buildReport({
    verdict: run.session.verdict,
    session: run.session,
    pending: { question: "1/2 + 1/3", answer: "2/5", correct: "5/6" },
    state,
    at: Date.now(),
  });

  const belief = getMisconception("m.equiv.one-part");
  assert.match(text, /# Mender diagnosis — Adding fractions/);
  assert.ok(text.includes(belief.name), "the belief is named");
  assert.ok(text.includes(belief.remedy.steps[0]), "the repair steps are present");
  assert.match(text, /\| # \| Question \| Answer given \| Right\? \| How sure \|/);
  assert.match(text, /1\/2 \+ 1\/3/, "the mistake that was brought in");
  assert.match(text, /What to practise next/, "the plan follows the diagnosis");
  assert.match(text, /No account, no upload/);
  const rows = text.split("\n").filter((line) => line.startsWith("| ") && !line.startsWith("| #") && !line.startsWith("|---"));
  assert.equal(rows.length, run.session.probes.length, "one evidence row per probe");
});

test("a slip report does not pretend there is a belief", () => {
  const slipVerdict = {
    ...run.session.verdict,
    misconception: null,
    isSlip: true,
    probability: 0.9,
    rootCause: null,
  };
  const text = buildReport({ verdict: slipVerdict, session: run.session, at: 0 });
  assert.match(text, /No stable belief/);
  assert.ok(text.includes("verification, not explanation"));
});

test("report filenames are sortable and contain no path characters", () => {
  const name = reportFilename(new Date("2026-12-03T09:05:00Z").getTime());
  assert.match(name, /^mender-diagnosis-2026120\d-\d{4}\.md$/);
  assert.ok(!name.includes("/"));
});
