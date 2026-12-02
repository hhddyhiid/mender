// Reading the mistake the student brought in.
//
// This is deliberately a small, honest pattern scan, not a general parser: it
// recognises the handful of error shapes the curriculum knows about, and says so
// when it cannot. When nothing matches, the diagnosis simply starts blind and
// asks.

const FRACTION = /(-?\d+)\s*\/\s*(-?\d+)/g;

const clean = (s) =>
  String(s ?? "")
    .toLowerCase()
    .replace(/[×✕·]/g, "*")
    .replace(/[÷]/g, "/")
    .replace(/[−–—]/g, "-")
    .replace(/\s+/g, " ")
    .trim();

function fractionsIn(text) {
  const out = [];
  let m;
  FRACTION.lastIndex = 0;
  while ((m = FRACTION.exec(text))) out.push([Number(m[1]), Number(m[2])]);
  return out;
}

function parseAnswerFraction(text) {
  FRACTION.lastIndex = 0;
  const m = FRACTION.exec(text);
  if (!m) return null;
  const d = Number(m[2]);
  if (!d) return null;
  return [Number(m[1]), d];
}

export function scanMistake({ question = "", answer = "", correct = "" } = {}) {
  const q = clean(question);
  const a = clean(answer);
  const c = clean(correct);
  const qf = fractionsIn(q);
  const ans = parseAnswerFraction(a);
  // Some inputs hold the working ("2(x + 3) = 2x + 3") and some hold only the
  // question with the answer in its own box, so scan the two together.
  const work = `${q} = ${a}`;

  // --- fraction addition / subtraction ---
  const addMatch = q.match(/(-?\d+)\/(\d+)\s*([+-])\s*(\d+)\/(\d+)/);
  if (addMatch && ans) {
    const [n1, d1] = [Number(addMatch[1]), Number(addMatch[2])];
    const [n2, d2] = [Number(addMatch[4]), Number(addMatch[5])];
    const across = [n1 + n2, d1 + d2];
    const keep = [n1 + n2, d1];
    const same = (x, y) => x[0] * y[1] === y[0] * x[1];
    if (same(ans, across)) {
      return {
        skillId: "frac.add",
        hint: "m.add.across",
        label: "Adds across",
        detail: `Your answer ${ans[0]}/${ans[1]} is exactly what adding tops and bottoms gives.`,
      };
    }
    if (same(ans, keep)) {
      return {
        skillId: "frac.add",
        hint: "m.add.keep-denom",
        label: "Keeps one denominator",
        detail: `Your answer ${ans[0]}/${ans[1]} adds the tops but keeps the first bottom.`,
      };
    }
  }

  // --- fraction multiplication ---
  const mulMatch = q.match(/(-?\d+)\/(\d+)\s*\*\s*(\d+)\/(\d+)/);
  if (mulMatch && ans) {
    const [n1, d1] = [Number(mulMatch[1]), Number(mulMatch[2])];
    const [n2, d2] = [Number(mulMatch[3]), Number(mulMatch[4])];
    if (ans[0] * (d1 + d2) === (n1 + n2) * ans[1]) {
      return {
        skillId: "frac.mul",
        hint: "m.mul.add-instead",
        label: "Adds when multiplying",
        detail: "Your answer matches adding the fractions rather than multiplying them.",
      };
    }
  }

  // --- comparing fractions ---
  const cmpMatch = q.match(/(\d+)\/(\d+).*?(?:vs\.?|or|,)\s*(\d+)\/(\d+)/);
  const asksCompare = /(larger|bigger|greater|smaller|which is more)/.test(q);
  if (cmpMatch && asksCompare && a) {
    const [a1, b1, a2, b2] = [1, 2, 3, 4].map((i) => Number(cmpMatch[i]));
    const leftWins = a1 * b2 > a2 * b1;
    const answerPicksLeft = /(first|left|^[^a-z]*(?=\d\/\d))/.test(a) || a.startsWith(`${a1}/${b1}`);
    const numericHeuristic =
      (a1 > a2 && a2 / b2 > a1 / b1) || (b1 > b2 && a2 / b2 > a1 / b1);
    return {
      skillId: "frac.compare",
      hint: "m.cmp.number-looking",
      label: "Compares the numbers",
      detail: `The comparison ${leftWins ? "favours the first fraction" : "favours the second"}; check whether your answer came from the size of the digits${numericHeuristic ? " — it usually does" : ""}.`,
      uncertain: true,
    };
  }

  // --- distribution ---
  const distMatch = work.match(/(\d+)\s*\(\s*x\s*([+-])\s*(\d+)\s*\)\s*=\s*([^=]+)/);
  if (distMatch) {
    const aCoef = Number(distMatch[1]);
    const sign = distMatch[2];
    const b = Number(distMatch[3]);
    const rhs = distMatch[4].replace(/\s/g, "");
    const expectedB = sign === "+" ? aCoef * b : -aCoef * b;
    const firstOnlyB = sign === "+" ? b : -b;
    if (rhs === `${aCoef}x${expectedB >= 0 ? "+" : "-"}${Math.abs(expectedB)}`) {
      return { skillId: "eq.distribute", hint: null, label: "This one is correct", detail: "The expansion checks out." };
    }
    if (rhs === `${aCoef}x${firstOnlyB >= 0 ? "+" : "-"}${Math.abs(firstOnlyB)}`) {
      return {
        skillId: "eq.distribute",
        hint: "m.dist.first-only",
        label: "Multiplies only the first term",
        detail: "The number outside the bracket reached x but not the second term.",
      };
    }
  }
  const negDist = work.match(/-\s*\(\s*x\s*-\s*(\d+)\s*\)\s*=\s*(.+)/);
  if (negDist) {
    const b = Number(negDist[1]);
    const rhs = negDist[2].replace(/\s/g, "");
    if (rhs === `-x-${b}`) {
      return {
        skillId: "eq.distribute",
        hint: "m.dist.negative",
        label: "Drops the sign inside",
        detail: "The minus outside did not change the sign of the second term.",
      };
    }
  }

  // --- solving ---
  const eqMatch = work.match(/(-?\d*)x\s*([+-])\s*(\d+)\s*=\s*(-?\d+)/);
  if (eqMatch) {
    const coef = eqMatch[1] === "" || eqMatch[1] === "-" ? (eqMatch[1] === "-" ? -1 : 1) : Number(eqMatch[1]);
    const sign = eqMatch[2];
    const b = Number(eqMatch[3]);
    const rhs = Number(eqMatch[4]);
    const solved = sign === "+" ? (rhs - b) / coef : (rhs + b) / coef;
    const signSlip = sign === "+" ? (rhs + b) / coef : (rhs - b) / coef;
    const oneSide = rhs / coef;
    const av = Number(a.replace(/[^0-9.\-]/g, ""));
    if (Number.isFinite(av)) {
      if (Math.abs(av - solved) < 1e-9) {
        return { skillId: "eq.solve", hint: null, label: "This one is correct", detail: "The solution checks out." };
      }
      if (Math.abs(av - signSlip) < 1e-9) {
        return {
          skillId: "eq.solve",
          hint: "m.eq.sign-move",
          label: "Moves terms unchanged",
          detail: "The term changed sides without changing sign.",
        };
      }
      if (Math.abs(av - oneSide) < 1e-9) {
        return {
          skillId: "eq.solve",
          hint: "m.eq.one-side",
          label: "Changes one side",
          detail: "The constant on the left was ignored when dividing.",
        };
      }
    }
  }

  // --- percentages ---
  const pct = q.match(/(\d+(?:\.\d+)?)\s*%/);
  const nums = (q.match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
  if (pct && nums.length >= 2) {
    const p = Number(pct[1]);
    const isOff = /(off|discount|sale|reduced|after)/.test(q);
    const isIncrease = /(increase|rise|up by|markup|more than)/.test(q);
    const av = Number(a.replace(/[^0-9.\-]/g, ""));
    if (Number.isFinite(av) && av > 0) {
      if (isOff) {
        const sale = nums.find((n) => n !== p) ?? 0;
        const original = sale / (1 - p / 100);
        if (Math.abs(av - sale * (1 + p / 100)) < 0.02) {
          return {
            skillId: "pct.reverse",
            hint: "m.pct.rev.wrong-base",
            label: "Reverses on the wrong base",
            detail: `Adding ${p}% back to ${sale} gives ${av.toFixed(2)}, but the percentage came off the original price (${original.toFixed(2)}).`,
          };
        }
      }
      if (isIncrease) {
        const base = nums.find((n) => n !== p) ?? 0;
        if (Math.abs(av - (base * p) / 100) < 0.02) {
          return {
            skillId: "pct.change",
            hint: "m.pct.mult-by-percent",
            label: "Multiplies by the percent",
            detail: `You computed the change (${((base * p) / 100).toFixed(2)}) rather than the new value.`,
          };
        }
      }
    }
  }

  void c;
  return null;
}
