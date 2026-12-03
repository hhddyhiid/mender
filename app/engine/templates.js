// Item templates.
//
// Every item is generated, never stored. A template receives a seeded RNG and
// returns a question whose wrong options are each *diagnostic*: choosing one
// carries a named misconception. That is what turns an ordinary quiz into an
// instrument — the answer choice, not just its correctness, is the signal.

import { makeRng } from "./rng.js";

const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));

export function reduce([n, d]) {
  const g = gcd(n, d) || 1;
  let rn = n / g;
  let rd = d / g;
  if (rd < 0) {
    rn = -rn;
    rd = -rd;
  }
  return [rn, rd];
}

const lcm = (a, b) => Math.abs(a * b) / (gcd(a, b) || 1);

export function fracHTML(n, d) {
  if (d === 1) return `<span class="frac whole">${n}</span>`;
  return (
    `<span class="frac" role="math" aria-label="${n} over ${d}">` +
    `<span class="num">${n}</span><span class="den">${d}</span></span>`
  );
}

export const fracText = (n, d) => (d === 1 ? String(n) : `${n}/${d}`);

const F = (n, d) => {
  const [rn, rd] = reduce([n, d]);
  return { html: fracHTML(rn, rd), text: fracText(rn, rd), value: rn / rd };
};

const money = (n) =>
  Number.isInteger(n) ? `$${n}` : `$${n.toFixed(2).replace(/\.00$/, "")}`;

const unique = (choices) => {
  const seen = new Set();
  const out = [];
  for (const c of choices) {
    if (seen.has(c.text)) continue;
    seen.add(c.text);
    out.push(c);
  }
  return out;
};

// ---------------------------------------------------------------------------
// Templates
// ---------------------------------------------------------------------------

export const TEMPLATES = [
  // ---- equivalent fractions ----
  {
    id: "tpl.equiv.which",
    skill: "frac.equiv",
    difficulty: 0.1,
    build(rng) {
      const d = rng.pick([2, 3, 4, 5, 6]);
      let n = rng.int(1, d - 1);
      while (gcd(n, d) !== 1 && n > 1) n -= 1;
      const k = rng.int(2, 3);
      // Keep the scaled form unreduced so the equality is visible: 1/2 × 3/3 = 3/6.
      const raw = (xn, xd) => ({ html: fracHTML(xn, xd), text: fracText(xn, xd), value: xn / xd });
      const correct = raw(n * k, d * k);
      const scaledTopOnly = raw(n * k, d);
      const addedOne = raw(n + 1, d + 1);
      const slip = raw(n * k + 1, d * k);
      const choices = unique([
        { ...correct, tags: [] },
        { ...scaledTopOnly, tags: ["m.equiv.one-part"] },
        { ...addedOne, tags: ["m.equiv.add-one"] },
        { ...slip, tags: [] },
      ]);
      if (choices.length < 4) throw new Error("equivalent-fraction options collided");
      return {
        id: "tpl.equiv.which",
        skill: "frac.equiv",
        difficulty: d >= 5 ? 0.25 : 0.1,
        prompt: `Which fraction is equal to ${fracHTML(n, d)}?`,
        promptText: `Which fraction is equal to ${n}/${d}?`,
        choices,
        correctIndex: choices.findIndex((c) => c.text === correct.text),
        solution: `Multiply the top and the bottom by the same number: ${n}/${d} × ${k}/${k} = ${correct.text}. There are ${k} times as many pieces and each is ${k} times smaller, so the value is unchanged.`,
      };
    },
  },
  {
    id: "tpl.equiv.fill",
    skill: "frac.equiv",
    difficulty: 0.2,
    build(rng) {
      const d = rng.pick([4, 5, 6, 8]);
      const k = rng.int(2, 3);
      const n = rng.int(1, d - 1);
      const targetDen = d * k;
      const correct = F(n * k, 1);
      const choices = [
        { ...correct, tags: [] },
        { ...F(n, 1), tags: ["m.equiv.one-part"] },
      ];
      // The "added the same number" option and a slip must stay distinct from
      // the two above, so search for a filler that does.
      const used = new Set(choices.map((c) => c.text));
      let added = null;
      for (let f = 1; f <= 6 && !added; f += 1) {
        const candidate = F(n + f, 1);
        if (!used.has(candidate.text)) {
          added = { ...candidate, tags: ["m.equiv.add-one"] };
          used.add(candidate.text);
        }
      }
      choices.push(added ?? { ...F(n + 1, 1), tags: ["m.equiv.add-one"] });
      for (let s = 1; s < 8; s += 1) {
        const slip = F(n * k + s, 1);
        if (!used.has(slip.text)) {
          choices.push({ ...slip, tags: [] });
          break;
        }
      }
      return {
        id: "tpl.equiv.fill",
        skill: "frac.equiv",
        difficulty: 0.2,
        prompt: `Fill the gap: ${fracHTML(n, d)} = ${fracHTML("#", targetDen)}`,
        promptText: `Fill the gap: ${n}/${d} = ?/${targetDen}`,
        choices,
        correctIndex: 0,
        solution: `The bottom went from ${d} to ${targetDen}, so it was multiplied by ${k}. The top must be multiplied by ${k} too: ${n} × ${k} = ${n * k}.`,
      };
    },
  },

  // ---- adding fractions ----
  {
    id: "tpl.add.unlike",
    skill: "frac.add",
    difficulty: 0.45,
    build(rng) {
      for (let attempt = 0; attempt < 60; attempt += 1) {
        const d1 = rng.pick([2, 3, 4, 5, 6, 8]);
        let d2 = rng.pick([3, 4, 5, 6, 8]);
        if (d2 === d1) d2 = d1 + 1;
        const n1 = rng.int(1, d1 - 1);
        const n2 = rng.int(1, d2 - 1);
        const L = lcm(d1, d2);
        const totalNum = n1 * (L / d1) + n2 * (L / d2);
        const correct = F(totalNum, L);
        const across = F(n1 + n2, d1 + d2);
        const keepDen = F(n1 + n2, d1);
        const slip = F(totalNum + 1, L);
        const choices = unique([
          { ...correct, tags: [] },
          { ...across, tags: ["m.add.across"] },
          { ...keepDen, tags: ["m.add.keep-denom"] },
          { ...slip, tags: [] },
        ]);
        if (choices.length < 4) continue;
        return {
          id: "tpl.add.unlike",
          skill: "frac.add",
          difficulty: 0.45,
          prompt: `${fracHTML(n1, d1)} + ${fracHTML(n2, d2)} = ?`,
          promptText: `${n1}/${d1} + ${n2}/${d2} = ?`,
          choices,
          correctIndex: choices.findIndex((c) => c.text === correct.text),
          solution: `Use ${L}ths: ${n1}/${d1} = ${n1 * (L / d1)}/${L} and ${n2}/${d2} = ${n2 * (L / d2)}/${L}. Together that is ${totalNum}/${L}${correct.text !== `${totalNum}/${L}` ? `, which reduces to ${correct.text}` : ""}.`,
        };
      }
      throw new Error("could not build a distinct fraction-sum item");
    },
  },

  // ---- comparing fractions ----
  {
    id: "tpl.cmp.pair",
    skill: "frac.compare",
    difficulty: 0.4,
    build(rng) {
      // Every pair is chosen so that "the bigger numbers win" points at the
      // wrong fraction. That is the whole purpose of the item: a comparison
      // where the numerals mislead is the only one that can show the belief.
      const pairs = [
        [3, 5, 2, 3],
        [5, 8, 2, 3],
        [3, 4, 5, 7],
        [5, 9, 4, 7],
        [2, 3, 3, 5],
        [5, 6, 7, 9],
        [7, 12, 3, 5],
        [4, 11, 3, 8],
        [6, 11, 3, 5],
        [7, 11, 4, 6],
      ];
      const [a, b, c, d] = rng.pick(pairs);
      const left = F(a, b);
      const right = F(c, d);
      const diff = left.value - right.value;
      if (Math.abs(diff) < 0.05) throw new Error("pair too close to call");
      const winner = diff > 0 ? "left" : "right";
      const choices = [
        { html: `<b>${fracHTML(a, b)}</b> is larger`, text: "left", tags: [] },
        { html: `<b>${fracHTML(c, d)}</b> is larger`, text: "right", tags: [] },
        { html: "They are equal", text: "equal", tags: [] },
      ];
      const correctIndex = winner === "left" ? 0 : 1;
      const wrong = correctIndex === 0 ? 1 : 0;
      // Tag the wrong option with the "bigger numbers win" belief. The pairs
      // above guarantee that reading points at it; if a draw ever contradicts
      // that, refuse the draw rather than ship a misleading tag.
      const wrongNums = correctIndex === 0 ? [c, d] : [a, b];
      const rightNums = correctIndex === 0 ? [a, b] : [c, d];
      if (!(wrongNums[0] > rightNums[0] || wrongNums[1] > rightNums[1])) {
        throw new Error("comparison pair does not mislead by numerals");
      }
      choices[wrong].tags = ["m.cmp.number-looking"];
      return {
        id: "tpl.cmp.pair",
        skill: "frac.compare",
        difficulty: 0.4,
        prompt: `Which is larger: ${fracHTML(a, b)} or ${fracHTML(c, d)}?`,
        promptText: `Which is larger: ${a}/${b} or ${c}/${d}?`,
        choices,
        correctIndex,
        solution: `Put both over the same denominator (${lcm(b, d)}): ${a}/${b} = ${a * (lcm(b, d) / b)}/${lcm(b, d)} and ${c}/${d} = ${c * (lcm(b, d) / d)}/${lcm(b, d)}. Now compare the tops.`,
      };
    },
  },

  // ---- multiplying fractions ----
  {
    id: "tpl.mul.unlike",
    skill: "frac.mul",
    difficulty: 0.5,
    build(rng) {
      for (let attempt = 0; attempt < 40; attempt += 1) {
        const d1 = rng.pick([2, 3, 4, 5, 6]);
        const d2 = rng.pick([2, 3, 4, 5, 6]);
        const n1 = rng.int(1, d1 - 1);
        const n2 = rng.int(1, d2 - 1);
        const correct = F(n1 * n2, d1 * d2);
        const addInstead = F(n1 + n2, d1 + d2);
        const cross = F(n1 * d2, d1 * n2);
        const slip = F(n1 * n2 + 1, d1 * d2);
        const choices = unique([
          { ...correct, tags: [] },
          { ...addInstead, tags: ["m.mul.add-instead"] },
          { ...cross, tags: ["m.mul.cross"] },
          { ...slip, tags: [] },
        ]);
        if (choices.length < 4) continue;
        return {
          id: "tpl.mul.unlike",
          skill: "frac.mul",
          difficulty: 0.5,
          prompt: `${fracHTML(n1, d1)} × ${fracHTML(n2, d2)} = ?`,
          promptText: `${n1}/${d1} × ${n2}/${d2} = ?`,
          choices,
          correctIndex: choices.findIndex((c) => c.text === correct.text),
          solution: `Multiply straight across: ${n1} × ${n2} = ${n1 * n2} on top, and ${d1} × ${d2} = ${d1 * d2} on the bottom, giving ${n1 * n2}/${d1 * d2}${correct.text !== `${n1 * n2}/${d1 * d2}` ? ` = ${correct.text}` : ""}. Taking a fraction of a fraction should make it smaller, and it did.`,
        };
      }
      throw new Error("could not build a distinct fraction-product item");
    },
  },

  // ---- solving linear equations ----
  {
    id: "tpl.eq.solve",
    skill: "eq.solve",
    difficulty: 0.35,
    build(rng) {
      const a = rng.pick([2, 3, 4, 5, 6]);
      const k = rng.int(1, 4);
      const b = a * k;
      const x = rng.int(2, 12);
      const c = a * x - b;
      if (c <= 0) throw new Error("negative right-hand side");
      const choices = unique([
        { html: `x = ${x}`, text: String(x), tags: [] },
        { html: `x = ${x + 2 * k}`, text: String(x + 2 * k), tags: ["m.eq.sign-move"] },
        { html: `x = ${x - k}`, text: String(x - k), tags: ["m.eq.one-side"] },
        { html: `x = ${x + 1}`, text: String(x + 1), tags: [] },
      ]);
      return {
        id: "tpl.eq.solve",
        skill: "eq.solve",
        difficulty: 0.35,
        prompt: `Solve for x: <b>${a}x</b> − <b>${b}</b> = <b>${c}</b>`,
        promptText: `Solve for x: ${a}x - ${b} = ${c}`,
        choices,
        correctIndex: 0,
        solution: `Add ${b} to both sides: ${a}x = ${c + b}. Then divide both sides by ${a}: x = ${x}. Check: ${a} × ${x} − ${b} = ${c}.`,
      };
    },
  },

  // ---- distribution ----
  {
    id: "tpl.dist.expand",
    skill: "eq.distribute",
    difficulty: 0.45,
    build(rng) {
      const a = rng.pick([2, 3, 4, 5, 6]);
      const b = rng.int(2, 9);
      const choices = unique([
        { html: `${a}x + ${a * b}`, text: `${a}x + ${a * b}`, tags: [] },
        { html: `${a}x + ${b}`, text: `${a}x + ${b}`, tags: ["m.dist.first-only"] },
        { html: `${a}x + ${a + b}`, text: `${a}x + ${a + b}`, tags: [] },
        { html: `${a}x − ${a * b}`, text: `${a}x - ${a * b}`, tags: ["m.dist.negative"] },
      ]);
      return {
        id: "tpl.dist.expand",
        skill: "eq.distribute",
        difficulty: 0.45,
        prompt: `Expand: <b>${a}</b>(x + <b>${b}</b>)`,
        promptText: `Expand: ${a}(x + ${b})`,
        choices,
        correctIndex: 0,
        solution: `The ${a} multiplies the whole bracket: ${a}·x + ${a}·${b} = ${a}x + ${a * b}. Test with x = 1: ${a}(1 + ${b}) = ${a * (1 + b)}.`,
      };
    },
  },
  {
    id: "tpl.dist.negative",
    skill: "eq.distribute",
    difficulty: 0.55,
    build(rng) {
      const b = rng.int(2, 9);
      const choices = unique([
        { html: `−x + ${b}`, text: `-x + ${b}`, tags: [] },
        { html: `−x − ${b}`, text: `-x - ${b}`, tags: ["m.dist.negative"] },
        { html: `x − ${b}`, text: `x - ${b}`, tags: [] },
        { html: `−x + ${b + 1}`, text: `-x + ${b + 1}`, tags: [] },
      ]);
      return {
        id: "tpl.dist.negative",
        skill: "eq.distribute",
        difficulty: 0.55,
        prompt: `Expand: <b>−</b>(x − <b>${b}</b>)`,
        promptText: `Expand: -(x - ${b})`,
        choices,
        correctIndex: 0,
        solution: `A minus in front is a factor of −1: −1·x + (−1)(−${b}) = −x + ${b}. Multiplying two negatives gives a positive.`,
      };
    },
  },

  // ---- percent change ----
  {
    id: "tpl.pct.increase",
    skill: "pct.change",
    difficulty: 0.4,
    build(rng) {
      const base = rng.pick([40, 60, 80, 120, 160, 200]);
      const p = rng.pick([10, 15, 20, 25, 50]);
      const change = (base * p) / 100;
      const choices = unique([
        { html: money(base + change), text: money(base + change), tags: [] },
        { html: money(change), text: money(change), tags: ["m.pct.mult-by-percent"] },
        { html: money(base - change), text: money(base - change), tags: [] },
        { html: money(base + p), text: money(base + p), tags: [] },
      ]);
      return {
        id: "tpl.pct.increase",
        skill: "pct.change",
        difficulty: 0.4,
        prompt: `A jacket costs ${money(base)}. The price goes up by <b>${p}%</b>. What is the new price?`,
        promptText: `A jacket costs ${money(base)}. The price goes up by ${p}%. What is the new price?`,
        choices,
        correctIndex: 0,
        solution: `The increase is ${p}% of ${money(base)} = ${money(change)}. New price = ${money(base)} + ${money(change)} = ${money(base + change)}, which is the same as multiplying by ${(1 + p / 100).toFixed(2)}.`,
      };
    },
  },
  {
    id: "tpl.pct.updown",
    skill: "pct.change",
    difficulty: 0.7,
    build(rng) {
      const base = rng.pick([80, 100, 120, 200]);
      const p = rng.pick([10, 20, 25]);
      const after = (base * (1 + p / 100) * (1 - p / 100));
      const choices = unique([
        { html: money(Number(after.toFixed(2))), text: money(Number(after.toFixed(2))), tags: [] },
        { html: money(base), text: money(base), tags: ["m.pct.base-new"] },
        { html: money(base - p), text: money(base - p), tags: [] },
        { html: money(Number((base * (1 + p / 100)).toFixed(2))), text: money(Number((base * (1 + p / 100)).toFixed(2))), tags: [] },
      ]);
      return {
        id: "tpl.pct.updown",
        skill: "pct.change",
        difficulty: 0.7,
        prompt: `A price of ${money(base)} rises by <b>${p}%</b>, then falls by <b>${p}%</b>. Final price?`,
        promptText: `A price of ${money(base)} rises by ${p}%, then falls by ${p}%. Final price?`,
        choices,
        correctIndex: 0,
        solution: `The second percentage is taken from a different base: ${money(base)} × ${(1 + p / 100).toFixed(2)} = ${money(Number((base * (1 + p / 100)).toFixed(2)))}, then × ${(1 - p / 100).toFixed(2)} = ${money(Number(after.toFixed(2)))}. Equal up and down moves leave a small net change.`,
      };
    },
  },

  // ---- reverse percent ----
  {
    id: "tpl.pct.reverse",
    skill: "pct.reverse",
    difficulty: 0.65,
    build(rng) {
      const original = rng.pick([120, 160, 200, 240, 300, 400]);
      const p = rng.pick([20, 25, 40, 50]);
      const sale = (original * (100 - p)) / 100;
      const wrongAdd = sale + (sale * p) / 100;
      const choices = unique([
        { html: money(original), text: money(original), tags: [] },
        { html: money(wrongAdd), text: money(wrongAdd), tags: ["m.pct.rev.wrong-base"] },
        { html: money(sale), text: money(sale), tags: [] },
        { html: money(Number((sale / (1 + p / 100)).toFixed(2))), text: money(Number((sale / (1 + p / 100)).toFixed(2))), tags: [] },
      ]);
      return {
        id: "tpl.pct.reverse",
        skill: "pct.reverse",
        difficulty: 0.65,
        prompt: `After a <b>${p}%</b> discount, a bag costs ${money(sale)}. What was the original price?`,
        promptText: `After a ${p}% discount, a bag costs ${money(sale)}. What was the original price?`,
        choices,
        correctIndex: 0,
        solution: `The sale price is ${100 - p}% of the original, so original = ${money(sale)} ÷ ${((100 - p) / 100).toFixed(2)} = ${money(original)}. Adding ${p}% of ${money(sale)} back answers a different question.`,
      };
    },
  },

  // ---- unit conversion ----
  {
    id: "tpl.unit.speed",
    skill: "unit.convert",
    difficulty: 0.5,
    build(rng) {
      const v = rng.pick([18, 36, 54, 72, 90, 108]);
      const correct = v / 3.6;
      const flipped = v * 3.6;
      const metresPerHour = v * 1000; // converted distance only
      const metresPerMin = (v * 1000) / 60;
      const choices = unique([
        { html: `${correct} m/s`, text: `${correct} m/s`, tags: [] },
        { html: `${flipped} m/s`, text: `${flipped} m/s`, tags: ["m.unit.flip"] },
        { html: `${metresPerHour} m/s`, text: `${metresPerHour} m/s`, tags: ["m.unit.partial"] },
        { html: `${Number(metresPerMin.toFixed(1))} m/s`, text: `${Number(metresPerMin.toFixed(1))} m/s`, tags: [] },
      ]);
      return {
        id: "tpl.unit.speed",
        skill: "unit.convert",
        difficulty: 0.5,
        prompt: `A car travels at <b>${v} km/h</b>. What is that in metres per second?`,
        promptText: `A car travels at ${v} km/h. What is that in metres per second?`,
        choices,
        correctIndex: 0,
        solution: `${v} km is ${v * 1000} m and 1 hour is 3600 s, so ${v} km/h = ${v * 1000}/3600 = ${correct} m/s. Dividing by 3.6 is the shortcut.`,
      };
    },
  },

  // ---- rates ----
  {
    id: "tpl.rate.average",
    skill: "unit.rate",
    difficulty: 0.75,
    build(rng) {
      const pairs = [
        [60, 120],
        [40, 60],
        [40, 120],
        [30, 60],
        [80, 120],
      ];
      const [v1, v2] = rng.pick(pairs);
      const correct = (2 * v1 * v2) / (v1 + v2);
      const mean = (v1 + v2) / 2;
      const faster = Math.max(v1, v2);
      const choices = unique([
        { html: `${correct} km/h`, text: `${correct} km/h`, tags: [] },
        { html: `${mean} km/h`, text: `${mean} km/h`, tags: ["m.rate.avg-speeds"] },
        { html: `${faster} km/h`, text: `${faster} km/h`, tags: [] },
        { html: `${v1 + v2} km/h`, text: `${v1 + v2} km/h`, tags: [] },
      ]);
      return {
        id: "tpl.rate.average",
        skill: "unit.rate",
        difficulty: 0.75,
        prompt: `You drive <b>120 km</b> at ${v1} km/h, then another <b>120 km</b> at ${v2} km/h. What is your average speed for the whole trip?`,
        promptText: `You drive 120 km at ${v1} km/h, then another 120 km at ${v2} km/h. What is your average speed?`,
        choices,
        correctIndex: 0,
        solution: `Total distance ${240} km. Time = 120/${v1} + 120/${v2} = ${(120 / v1 + 120 / v2).toFixed(2)} h. Average speed = 240 ÷ ${(120 / v1 + 120 / v2).toFixed(2)} = ${correct} km/h. The slow leg takes more time, so the plain average over-weights the fast one.`,
      };
    },
  },
  {
    id: "tpl.rate.pipes",
    skill: "unit.rate",
    difficulty: 0.8,
    build(rng) {
      const pairs = [
        [2, 3],
        [3, 6],
        [4, 6],
        [6, 12],
        [3, 4],
      ];
      const [t1, t2] = rng.pick(pairs);
      const hours = (t1 * t2) / (t1 + t2);
      const choices = unique([
        { html: `${Number(hours.toFixed(2))} hours`, text: `${Number(hours.toFixed(2))} hours`, tags: [] },
        { html: `${t1 + t2} hours`, text: `${t1 + t2} hours`, tags: ["m.rate.add-times"] },
        { html: `${(t1 + t2) / 2} hours`, text: `${(t1 + t2) / 2} hours`, tags: [] },
        { html: `${Math.min(t1, t2)} hours`, text: `${Math.min(t1, t2)} hours`, tags: [] },
      ]);
      return {
        id: "tpl.rate.pipes",
        skill: "unit.rate",
        difficulty: 0.8,
        prompt: `One pipe fills a tank in <b>${t1} h</b>, another in <b>${t2} h</b>. How long do they take together?`,
        promptText: `One pipe fills a tank in ${t1} h, another in ${t2} h. How long together?`,
        choices,
        correctIndex: 0,
        solution: `Rates add, times do not: 1/${t1} + 1/${t2} = ${(1 / t1 + 1 / t2).toFixed(3)} tank per hour, so the time is ${Number((1 / (1 / t1 + 1 / t2)).toFixed(2))} h.`,
      };
    },
  },
];

export const TEMPLATE_BY_ID = new Map(TEMPLATES.map((t) => [t.id, t]));

export function templatesForSkill(skillId) {
  return TEMPLATES.filter((t) => t.skill === skillId);
}

/** Build one item; `seed` makes it reproducible. */
export function buildItem(templateId, seed) {
  const tpl = TEMPLATE_BY_ID.get(templateId);
  if (!tpl) throw new Error(`unknown template ${templateId}`);
  const item = tpl.build(makeRng(seed));
  item.seed = seed;
  item.instanceId = `${templateId}:${seed}`;
  return item;
}
