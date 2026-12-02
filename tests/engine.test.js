import test from "node:test";
import assert from "node:assert/strict";

import { SKILLS, MISCONCEPTIONS, hypothesesFor, prereqChain, getMisconception } from "../app/engine/curriculum.js";
import { TEMPLATES, buildItem, fracHTML } from "../app/engine/templates.js";
import { makeRng } from "../app/engine/rng.js";
import {
  entropy,
  expectedInformationGain,
  likelihoods,
  normalize,
  observe,
} from "../app/engine/belief.js";
import { createSession, nextProbe, answerProbe, buildVerdict } from "../app/engine/diagnose.js";
import { applyAnswer, blankSkillState, masteryOf, retention } from "../app/engine/mastery.js";
import { blankState, recordAnswer, recordSession, calibration, exportState, importState } from "../app/engine/state.js";
import { buildToday } from "../app/engine/schedule.js";
import { scanMistake } from "../app/engine/mistake.js";

const ALL_TAGS = new Set(MISCONCEPTIONS.map((m) => m.id));

test("curriculum graph is well formed", () => {
  for (const skill of SKILLS) {
    for (const p of skill.prereqs) {
      assert.ok(SKILLS.some((s) => s.id === p), `${skill.id} has unknown prereq ${p}`);
    }
    const chain = prereqChain(skill.id);
    assert.equal(chain[chain.length - 1].id, skill.id);
  }
  for (const m of MISCONCEPTIONS) {
    assert.ok(SKILLS.some((s) => s.id === m.skill), `${m.id} points at unknown skill`);
    assert.ok(m.name && m.statement && m.remedy?.steps?.length >= 2, `${m.id} is thin`);
  }
  const hyps = hypothesesFor("frac.add");
  const ids = hyps.map((h) => h.id);
  assert.equal(new Set(ids).size, ids.length, "duplicate hypotheses");
  assert.ok(ids.includes("none"));
  assert.ok(ids.includes("m.add.across"));
  assert.ok(ids.includes("m.equiv.one-part"), "prerequisite beliefs must be live hypotheses");
});

test("every template builds valid, distinct items over many seeds", () => {
  for (const tpl of TEMPLATES) {
    let built = 0;
    for (let i = 0; i < 120; i += 1) {
      let item;
      try {
        item = buildItem(tpl.id, `${tpl.id}:${i}`);
      } catch {
        continue; // templates may reject a draw (e.g. two fractions too close)
      }
      built += 1;
      assert.ok(item.prompt.includes("<b>") || item.prompt.includes("frac"), `${tpl.id} prompt markup`);
      assert.ok(item.choices.length >= 3, `${tpl.id} needs at least 3 choices`);
      assert.ok(Number.isInteger(item.correctIndex), `${tpl.id} correctIndex`);
      assert.ok(item.correctIndex >= 0 && item.correctIndex < item.choices.length, `${tpl.id} correctIndex range`);
      const texts = item.choices.map((c) => c.text);
      assert.equal(new Set(texts).size, texts.length, `${tpl.id} duplicate choice text: ${texts.join(" | ")}`);
      assert.deepEqual(item.choices[item.correctIndex].tags ?? [], [], `${tpl.id} correct choice must not be tagged`);
      for (const c of item.choices) {
        for (const tag of c.tags ?? []) assert.ok(ALL_TAGS.has(tag), `${tpl.id} unknown tag ${tag}`);
      }
      for (const c of item.choices) {
        assert.ok(c.text.length > 0 && c.html.length > 0, `${tpl.id} empty choice`);
      }
      assert.ok(item.solution.length > 20, `${tpl.id} needs a solution`);
    }
    assert.ok(built > 20, `${tpl.id} built too rarely (${built})`);
  }
});

test("fracHTML renders an accessible fraction", () => {
  const html = fracHTML(3, 4);
  assert.match(html, /aria-label="3 over 4"/);
  assert.match(html, /class="num">3</);
  assert.match(html, /class="den">4</);
});

test("likelihoods are distributions and evidence moves beliefs", () => {
  const item = buildItem("tpl.add.unlike", "test");
  const hyps = hypothesesFor("frac.add");
  for (const h of hyps) {
    const lh = likelihoods(item, h.id);
    assert.ok(Math.abs(lh.reduce((a, b) => a + b, 0) - 1) < 1e-9);
  }
  const prior = normalize(hyps.map(() => 1));
  const taggedIndex = item.choices.findIndex((c) => (c.tags ?? []).includes("m.add.across"));
  const { posterior } = observe(hyps, prior, item, taggedIndex);
  const i = hyps.findIndex((h) => h.id === "m.add.across");
  assert.ok(posterior[i] > prior[i] * 1.5, "the named belief should gain");
});

test("entropy and information gain behave", () => {
  assert.equal(entropy([1, 0, 0]), 0);
  assert.ok(Math.abs(entropy([0.5, 0.5]) - 1) < 1e-9);
  const item = buildItem("tpl.add.unlike", "gain");
  const hyps = hypothesesFor("frac.add");
  // A state that already knows the answer gains nothing.
  const certain = hyps.map((h) => (h.id === "m.add.across" ? 1 : 0));
  assert.ok(expectedInformationGain(item, hyps, certain) < 1e-6);
  const unsure = hyps.map(() => 1 / hyps.length);
  assert.ok(expectedInformationGain(item, hyps, unsure) > 0.001);
});

test("the agent identifies a planted misconception within five probes", () => {
  const cases = [
    ["frac.add", "m.add.across"],
    ["frac.add", "m.equiv.one-part"],
    ["frac.equiv", "m.equiv.add-one"],
    ["frac.mul", "m.mul.add-instead"],
    ["eq.solve", "m.eq.sign-move"],
    ["eq.distribute", "m.dist.first-only"],
    ["pct.change", "m.pct.mult-by-percent"],
    ["pct.reverse", "m.pct.rev.wrong-base"],
    ["unit.convert", "m.unit.flip"],
    ["unit.rate", "m.rate.avg-speeds"],
  ];
  let hits = 0;
  let trials = 0;
  for (const [skillId, belief] of cases) {
    for (let s = 0; s < 6; s += 1) {
      const rng = makeRng(`sim:${skillId}:${belief}:${s}`);
      const session = createSession({ skillId, seed: `sim:${skillId}:${belief}:${s}` });
      let guard = 0;
      while (!session.finished && guard < 8) {
        guard += 1;
        const probe = nextProbe(session);
        if (!probe?.item) break;
        const item = probe.item;
        const tagged = item.choices
          .map((c, i) => ({ c, i }))
          .filter(({ c }) => (c.tags ?? []).includes(belief));
        let choice;
        if (tagged.length) {
          choice = tagged[0].i;
        } else if (rng.next() < 0.75) {
          choice = item.correctIndex;
        } else {
          choice = rng.int(0, item.choices.length - 1);
        }
        answerProbe(session, { item }, choice, 70);
      }
      trials += 1;
      if (session.verdict?.misconception?.id === belief) hits += 1;
      assert.ok(session.probes.length <= 5, "never more than five probes");
    }
  }
  const rate = hits / trials;
  assert.ok(rate >= 0.8, `identification rate too low: ${(rate * 100).toFixed(0)}%`);
});

test("mastery rises with correct answers and decays with time", () => {
  let st = blankSkillState();
  const before = masteryOf(st);
  st = applyAnswer(st, { correct: true, difficulty: 0.4, at: 1000 });
  assert.ok(masteryOf(st) > before);
  const soon = retention(st, 1000 + 3600000);
  const later = retention(st, 1000 + 10 * 86400000);
  assert.ok(soon > later);
  assert.ok(later >= 0);
});

test("state records answers, sessions and calibration", () => {
  let state = blankState();
  const item = buildItem("tpl.eq.solve", "state");
  state = recordAnswer(state, {
    skillId: "eq.solve",
    item,
    choiceIndex: item.correctIndex,
    confidence: 80,
    at: 1000,
  });
  assert.equal(state.answers.length, 1);
  assert.equal(state.skills["eq.solve"].n, 1);
  assert.equal(state.skills["eq.solve"].correct, 1);
  const cal = calibration(state);
  assert.equal(cal.n, 1);
  assert.ok(cal.brier < 0.1);

  state = recordSession(state, {
    skillId: "eq.solve",
    verdict: { misconception: getMisconception("m.eq.sign-move"), probability: 0.86 },
    at: 2000,
  });
  assert.equal(state.sessions.length, 1);
  assert.equal(state.misconceptions["m.eq.sign-move"].confirmed, true);

  const round = importState(exportState(state));
  assert.deepEqual(round.answers, state.answers);
  assert.deepEqual(round.skills, state.skills);
  assert.throws(() => importState({ state: { version: 99 } }));
});

test("the planner puts a fresh diagnosis first and explains why", () => {
  let state = blankState();
  state = recordSession(state, {
    skillId: "pct.reverse",
    verdict: { misconception: getMisconception("m.pct.rev.wrong-base"), probability: 0.88 },
    at: Date.now(),
  });
  const plan = buildToday(state, Date.now());
  assert.equal(plan.cards[0].skillId, "pct.reverse");
  assert.match(plan.cards[0].reason, /diagnosis/i);
  assert.ok(plan.total >= 1);
});

test("the mistake scanner recognises the demo errors and stays quiet otherwise", () => {
  const frac = scanMistake({ question: "1/2 + 1/3", answer: "2/5", correct: "5/6" });
  assert.equal(frac.skillId, "frac.add");
  assert.equal(frac.hint, "m.add.across");

  const dist = scanMistake({ question: "Expand 2(x + 3)", answer: "2x + 3", correct: "2x + 6" });
  assert.equal(dist.skillId, "eq.distribute");
  assert.equal(dist.hint, "m.dist.first-only");

  const eq = scanMistake({ question: "Solve 3x - 6 = 12", answer: "6", correct: "6" });
  assert.equal(eq.skillId, "eq.solve");
  assert.equal(eq.hint, null);

  const percent = scanMistake({
    question: "A bag is 25% off and costs $80. What was the original price?",
    answer: "$100",
    correct: "$106.67",
  });
  assert.equal(percent.skillId, "pct.reverse");

  const nothing = scanMistake({ question: "What is the capital of France?", answer: "Lyon", correct: "Paris" });
  assert.equal(nothing, null);
});
