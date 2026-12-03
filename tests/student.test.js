// The claim the product makes: given a mistake, it can recover the belief that
// produced it. These tests hold the claim to the same simulation the browser
// benchmark runs, so the number in the UI cannot be a hand-written constant.

import test from "node:test";
import assert from "node:assert/strict";

import { MISCONCEPTIONS, getSkill } from "../app/engine/curriculum.js";
import {
  BENCHMARK_SNAPSHOT,
  simulateDiagnosis,
  benchmark,
} from "../app/engine/student.js";

test("every named misconception is recovered from its own topic", () => {
  const failures = [];
  for (const m of MISCONCEPTIONS) {
    let hits = 0;
    const seeds = 10;
    for (let s = 0; s < seeds; s += 1) {
      const run = simulateDiagnosis({ skillId: m.skill, beliefId: m.id, seed: `t:${m.id}:${s}` });
      if (run.identified) hits += 1;
      assert.ok(run.probes <= 5, `${m.id} used ${run.probes} probes`);
    }
    const rate = hits / seeds;
    if (rate < 0.9) failures.push(`${m.id} ${getSkill(m.skill).name}: ${Math.round(rate * 100)}%`);
  }
  assert.deepEqual(failures, [], `recovery below 90%: ${failures.join(", ")}`);
});

test("the published benchmark number matches the engine", () => {
  const run = benchmark({ seeds: BENCHMARK_SNAPSHOT.seeds });
  assert.equal(run.tests, BENCHMARK_SNAPSHOT.tests);
  assert.equal(run.hits, BENCHMARK_SNAPSHOT.hits);
  assert.ok(Math.abs(run.rate - BENCHMARK_SNAPSHOT.rate) < 1e-9);
  assert.ok(Math.abs(run.meanProbes - BENCHMARK_SNAPSHOT.meanProbes) < 0.01);
  assert.equal(run.perfect, BENCHMARK_SNAPSHOT.perfect);
  assert.ok(run.rate >= 0.97, `overall recovery too low: ${run.rate}`);
});

test("a simulated diagnosis is reproducible and ends with a verdict", () => {
  const a = simulateDiagnosis({ skillId: "frac.add", beliefId: "m.equiv.one-part", seed: "same" });
  const b = simulateDiagnosis({ skillId: "frac.add", beliefId: "m.equiv.one-part", seed: "same" });
  assert.deepEqual(
    a.trace.map((t) => [t.item.promptText, t.choiceIndex]),
    b.trace.map((t) => [t.item.promptText, t.choiceIndex]),
  );
  assert.ok(a.session.verdict, "a session must end in a verdict");
  assert.ok(a.trace.length >= 2, "at least two probes before naming a belief");
});

test("a diagnosis may step back into a prerequisite and say so", () => {
  // The demo case: the mistake is a fraction sum, the belief is equivalence.
  const run = simulateDiagnosis({
    skillId: "frac.add",
    beliefId: "m.equiv.one-part",
    seed: "demo:frac.add:m.equiv.one-part:0",
  });
  assert.equal(run.identified, true);
  assert.ok(
    run.trace.some((t) => t.item.skill !== "frac.add"),
    "the trace should contain a prerequisite probe",
  );
  assert.ok(run.session.verdict.rootCause, "the verdict should name the prerequisite");
  assert.ok(run.trace.every((t) => typeof t.reason === "string" && t.reason.length > 10));
});

test("the agent does not conclude 'a slip' before testing a likely cause", () => {
  // A student who only shows the belief on the one item family that can express
  // it must still be caught, rather than written off after three easy answers.
  const run = simulateDiagnosis({ skillId: "unit.rate", beliefId: "m.rate.add-times", seed: "slip-trap" });
  assert.equal(run.identified, true);
  assert.ok(
    run.trace.some((t) => t.target === "m.rate.add-times"),
    "the probe should have been chosen to test the untested belief",
  );
});
