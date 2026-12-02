// The curriculum is intentionally small and deep: four domains, ten skills,
// sixteen named misconceptions. Every misconception is something a real student
// actually believes, written so the remediation can attack the belief rather
// than the arithmetic.
//
// The graph matters as much as the list: a wrong answer in "adding fractions"
// can be caused by a belief that belongs to its prerequisite ("equivalent
// fractions"). Mender treats those prerequisite beliefs as live hypotheses, so
// the diagnosis can end three topics back from where the mistake appeared.

export const DOMAINS = [
  {
    id: "fractions",
    name: "Fractions",
    color: "#D9532B",
    tint: "#FBE7DE",
    blurb: "Parts of a whole, and the rules that keep them comparable.",
  },
  {
    id: "algebra",
    name: "Linear equations",
    color: "#256B63",
    tint: "#DDEEEA",
    blurb: "Keeping both sides equal while you undo what was done.",
  },
  {
    id: "percent",
    name: "Percentages",
    color: "#5B4BC4",
    tint: "#E7E3FA",
    blurb: "Change measured against a base — and which base that is.",
  },
  {
    id: "rates",
    name: "Rates & units",
    color: "#A8701A",
    tint: "#F7EBD4",
    blurb: "How much per how much, and what happens when units flip.",
  },
];

export const SKILLS = [
  {
    id: "frac.equiv",
    domain: "fractions",
    name: "Equivalent fractions",
    short: "Equivalence",
    prereqs: [],
    blurb: "Multiplying or dividing the top and bottom by the same number does not change the value.",
    anchor: "3/4 = 9/12",
  },
  {
    id: "frac.add",
    domain: "fractions",
    name: "Adding fractions",
    short: "Addition",
    prereqs: ["frac.equiv"],
    blurb: "Only like-sized parts can be counted together, so the denominators must agree first.",
    anchor: "1/2 + 1/3 = 5/6",
  },
  {
    id: "frac.compare",
    domain: "fractions",
    name: "Comparing fractions",
    short: "Comparison",
    prereqs: ["frac.equiv"],
    blurb: "Which is larger depends on the size of the parts, not on how big the numbers look.",
    anchor: "3/5 < 2/3",
  },
  {
    id: "frac.mul",
    domain: "fractions",
    name: "Multiplying fractions",
    short: "Multiplication",
    prereqs: ["frac.equiv"],
    blurb: "A fraction of a fraction: multiply across, and expect a smaller result.",
    anchor: "2/3 × 3/4 = 1/2",
  },
  {
    id: "eq.solve",
    domain: "algebra",
    name: "Solving linear equations",
    short: "Solving",
    prereqs: [],
    blurb: "Whatever you do to one side, you must do to the other.",
    anchor: "3x + 5 = 20 → x = 5",
  },
  {
    id: "eq.distribute",
    domain: "algebra",
    name: "Distribution & signs",
    short: "Distribution",
    prereqs: ["eq.solve"],
    blurb: "A factor outside the bracket multiplies every term inside it, with its sign.",
    anchor: "2(x + 3) = 2x + 6",
  },
  {
    id: "pct.change",
    domain: "percent",
    name: "Percent change",
    short: "Change",
    prereqs: ["frac.mul"],
    blurb: "A 20% increase multiplies by 1.20, not by 0.20.",
    anchor: "$50 + 20% = $60",
  },
  {
    id: "pct.reverse",
    domain: "percent",
    name: "Reverse percentages",
    short: "Reverse",
    prereqs: ["pct.change"],
    blurb: "If the price already changed, the base is the price before the change.",
    anchor: "$80 after 25% off → original $106.67",
  },
  {
    id: "unit.convert",
    domain: "rates",
    name: "Unit conversion",
    short: "Conversion",
    prereqs: ["frac.mul"],
    blurb: "km/h to m/s divides by 3.6, because both distance and time change scale.",
    anchor: "36 km/h = 10 m/s",
  },
  {
    id: "unit.rate",
    domain: "rates",
    name: "Rates & averages",
    short: "Rates",
    prereqs: ["unit.convert"],
    blurb: "Averages of rates must be weighted by the distance or the time they covered.",
    anchor: "60 km/h and 120 km/h over equal distance → 80 km/h",
  },
];

export const MISCONCEPTIONS = [
  // ---------------- fractions: equivalence ----------------
  {
    id: "m.equiv.one-part",
    skill: "frac.equiv",
    name: "Scales only the top",
    statement: "To make an equivalent fraction you only have to change the numerator.",
    signal: "1/2 becomes 2/2, or 3/4 becomes 6/4.",
    why: "The student is treating a fraction as two separate numbers instead of one quantity. Doubling the top doubles the value; doubling both keeps it.",
    remedy: {
      idea: "A fraction is one number. Change the number of pieces and their size together, or the value moves.",
      steps: [
        "Ask: what happened to the size of each piece? If there are twice as many pieces but each is half as big, the total is unchanged.",
        "Write the scale factor next to both numbers, not just the top one: 3/4 × 2/2 = 6/8.",
        "Check by cross-multiplying: 3 × 8 should equal 4 × 6.",
      ],
    },
  },
  {
    id: "m.equiv.add-one",
    skill: "frac.equiv",
    name: "Adds the same number",
    statement: "Adding the same number to the top and bottom gives an equivalent fraction.",
    signal: "3/4 = 4/5 because both got one bigger.",
    why: "Equivalence is preserved by multiplying, not by adding. Adding changes the ratio because the two parts are different sizes.",
    remedy: {
      idea: "Test it with a picture: 3/4 is three of four slices; 4/5 is four of five slices. The share is not the same.",
      steps: [
        "Compare with the same pizza size: 3/4 leaves one quarter over; 4/5 leaves one fifth over.",
        "Only multiplying both parts by the same factor is allowed.",
      ],
    },
  },

  // ---------------- fractions: addition ----------------
  {
    id: "m.add.across",
    skill: "frac.add",
    name: "Adds across",
    statement: "Add the numerators and add the denominators, like two columns.",
    signal: "1/2 + 1/3 = 2/5.",
    why: "The student is applying the shape of multiplication to a sum. Parts of different sizes cannot be counted as if they were the same.",
    remedy: {
      idea: "You can only add parts that are the same size. Halves and thirds are not the same size until both are turned into sixths.",
      steps: [
        "Make the denominators match first: 1/2 = 3/6 and 1/3 = 2/6.",
        "Only then count the numerators: 3/6 + 2/6 = 5/6.",
        "Sanity check: 1/2 plus something positive must be bigger than 1/2. 2/5 is not.",
      ],
    },
  },
  {
    id: "m.add.keep-denom",
    skill: "frac.add",
    name: "Keeps one denominator",
    statement: "You add the tops and keep whichever bottom number is already there.",
    signal: "1/2 + 1/3 = 2/3, or 2/5 + 1/5 = 3/10.",
    why: "The student has memorised 'same denominator, add the tops' and applies it even when the denominators differ.",
    remedy: {
      idea: "That rule is real, but it only works when the parts are already the same size.",
      steps: [
        "Check the denominators before adding. If they differ, convert first.",
        "Convert with the equivalence rule you already know: multiply top and bottom by the same number.",
      ],
    },
  },

  // ---------------- fractions: comparison ----------------
  {
    id: "m.cmp.number-looking",
    skill: "frac.compare",
    name: "Compares the numbers, not the shares",
    statement: "The fraction with the bigger numbers is the bigger fraction.",
    signal: "3/8 > 2/3 because 3 > 2, or 3/5 > 2/3 because 5 > 3.",
    why: "The student reads the top and the bottom as separate quantities, so the size of each piece never enters the comparison. A fraction is a relationship, not a pair of numbers.",
    remedy: {
      idea: "Before comparing, turn both fractions into the same kind of slice, or estimate each as a share of one.",
      steps: [
        "Estimate: 3/8 is a bit over a third; 2/3 is two thirds. The numbers 3 and 8 were never the point.",
        "Confirm with a common denominator: 3/8 = 9/24 and 2/3 = 16/24.",
      ],
    },
  },

  // ---------------- fractions: multiplication ----------------
  {
    id: "m.mul.add-instead",
    skill: "frac.mul",
    name: "Adds when multiplying",
    statement: "Multiplying fractions means adding the numerators and the denominators.",
    signal: "2/3 × 3/4 = 5/7.",
    why: "The student has one procedure for combining fractions and reaches for it regardless of the operation.",
    remedy: {
      idea: "'Of' is the key word. Two thirds of three quarters must be smaller than three quarters.",
      steps: [
        "Multiply across: 2 × 3 over 3 × 4 = 6/12 = 1/2.",
        "Check the size: multiplying by a fraction below 1 always shrinks the number.",
      ],
    },
  },
  {
    id: "m.mul.cross",
    skill: "frac.mul",
    name: "Cross-multiplies",
    statement: "Multiplying fractions uses the diagonal rule, like comparing them.",
    signal: "2/3 × 3/4 = 8/9.",
    why: "Cross-multiplication belongs to comparing two fractions. It produces a single comparison number, not a product.",
    remedy: {
      idea: "Two different jobs use the diagonals: checking equality, and multiplying. Only the second one gives an answer that can still be a fraction.",
      steps: [
        "Multiplying: straight across, top with top and bottom with bottom.",
        "Comparing: cross-multiply and compare the two results.",
      ],
    },
  },

  // ---------------- algebra: solving ----------------
  {
    id: "m.eq.sign-move",
    skill: "eq.solve",
    name: "Moves terms unchanged",
    statement: "A term can move to the other side of the equals sign without changing sign.",
    signal: "x + 5 = 12 becomes x = 12 + 5.",
    why: "The student is moving symbols by rule of thumb instead of undoing an operation on both sides. Adding 5 to the right must also happen on the left.",
    remedy: {
      idea: "Moving a term is really subtracting it from both sides. Subtraction is what flips the sign.",
      steps: [
        "Write the operation you apply under both sides, every time.",
        "x + 5 = 12 → subtract 5 from both sides → x = 7.",
        "Substitute back to check: 7 + 5 = 12.",
      ],
    },
  },
  {
    id: "m.eq.one-side",
    skill: "eq.solve",
    name: "Changes one side",
    statement: "You only have to apply the operation to the side you are working on.",
    signal: "2x = 10 becomes x = 10 (divide the left by 2, leave the right).",
    why: "The equation is a balance. What is done to one side changes the value of the whole statement unless the other side changes too.",
    remedy: {
      idea: "An equation is a promise that two sides are the same number. Anything that breaks that promise is not a legal move.",
      steps: [
        "Say the move out loud as an operation on both sides.",
        "2x = 10 → divide both sides by 2 → x = 5.",
      ],
    },
  },

  // ---------------- algebra: distribution ----------------
  {
    id: "m.dist.first-only",
    skill: "eq.distribute",
    name: "Multiplies only the first term",
    statement: "A number before a bracket multiplies the first thing inside it.",
    signal: "2(x + 3) = 2x + 3.",
    why: "The student sees the bracket as grouping only its first term. The factor applies to the whole bracket because the bracket is one multiplied quantity.",
    remedy: {
      idea: "Draw arrows from the outside number to every term inside, including the last one.",
      steps: [
        "Expand slowly: 2(x + 3) = 2·x + 2·3 = 2x + 6.",
        "Check with a number: let x = 1. 2(4) = 8, and 2+6 = 8.",
      ],
    },
  },
  {
    id: "m.dist.negative",
    skill: "eq.distribute",
    name: "Drops the sign inside",
    statement: "A minus before a bracket only affects the first term.",
    signal: "−(x − 3) = −x − 3.",
    why: "The minus is a factor of −1, so it multiplies every term; multiplying −3 by −1 gives +3.",
    remedy: {
      idea: "A minus in front is a −1 in disguise. Multiply every term by −1.",
      steps: [
        "Rewrite −(x − 3) as −1·(x − 3).",
        "Distribute: −x + 3.",
        "Test with x = 5: −(2) = −2, and −5 + 3 = −2.",
      ],
    },
  },

  // ---------------- percent: change ----------------
  {
    id: "m.pct.mult-by-percent",
    skill: "pct.change",
    name: "Multiplies by the percent",
    statement: "A 20% increase means multiplying by 0.20.",
    signal: "$50 increased by 20% = $10.",
    why: "The student computes the change and stops, reporting it as the new value. The original amount has to stay in the answer.",
    remedy: {
      idea: "Two steps that can be merged: find the change, then add it to the original. That is the same as multiplying by 1 + 0.20.",
      steps: [
        "Change = 0.20 × 50 = 10.",
        "New value = 50 + 10 = 60, which is 1.20 × 50.",
        "For a decrease, multiply by 1 − 0.20 = 0.80.",
      ],
    },
  },
  {
    id: "m.pct.base-new",
    skill: "pct.change",
    name: "Changes the base midway",
    statement: "When a value changes twice, each percentage applies to the latest number without noting that the base moved.",
    signal: "A price up 10% then down 10% is back where it started.",
    why: "The second percentage is taken of a different base, so equal up-and-down moves do not cancel; they leave a small net loss.",
    remedy: {
      idea: "Every percentage has a base. Name the base before you multiply.",
      steps: [
        "Track the value after each step, and treat it as the new base.",
        "100 × 1.10 = 110; 110 × 0.90 = 99, not 100.",
      ],
    },
  },

  // ---------------- percent: reverse ----------------
  {
    id: "m.pct.rev.wrong-base",
    skill: "pct.reverse",
    name: "Reverses on the wrong base",
    statement: "To undo a 25% discount, add 25% back to the sale price.",
    signal: "$80 after 25% off → original $100.",
    why: "The discount was taken from the original price, not from the sale price. Adding a percentage of the sale price uses the wrong base, so the reversal lands short every time.",
    remedy: {
      idea: "Work backwards with the multiplier. If the sale price is 75% of the original, divide by 0.75.",
      steps: [
        "Original × 0.75 = 80.",
        "Original = 80 ÷ 0.75 = 106.67.",
        "Check forward: 106.67 × 0.75 ≈ 80.",
      ],
    },
  },

  // ---------------- units: conversion ----------------
  {
    id: "m.unit.flip",
    skill: "unit.convert",
    name: "Flips the conversion factor",
    statement: "To go from km/h to m/s you multiply by 3.6.",
    signal: "36 km/h = 129.6 m/s.",
    why: "The student remembers the number 3.6 but not which direction makes the unit smaller. Metres per second are smaller units, so the number must grow — but 3.6 is the divisor here.",
    remedy: {
      idea: "Decide the direction from the size of the unit, then attach the factor.",
      steps: [
        "1 km = 1000 m and 1 h = 3600 s, so 1 km/h = 1000/3600 m/s = 1/3.6 m/s.",
        "Divide by 3.6 going to m/s; multiply going to km/h.",
        "Sanity check: a car at 36 km/h covers 10 m each second, not 130.",
      ],
    },
  },
  {
    id: "m.unit.partial",
    skill: "unit.convert",
    name: "Converts one unit only",
    statement: "Changing kilometres to metres is enough; the hours stay the same.",
    signal: "36 km/h = 36000 m/h, reported as m/s.",
    why: "A rate has two units. Converting only the top leaves a value in the wrong unit and inflates it by 3600.",
    remedy: {
      idea: "Convert every unit in the expression, then simplify the fraction of units.",
      steps: [
        "Write it as a fraction: 36 km / 1 h.",
        "Replace both: 36000 m / 3600 s.",
        "Divide: 10 m/s.",
      ],
    },
  },

  // ---------------- units: rates ----------------
  {
    id: "m.rate.avg-speeds",
    skill: "unit.rate",
    name: "Averages the speeds",
    statement: "The average speed is the ordinary average of the speeds you travelled at.",
    signal: "60 km/h then 120 km/h → average 90 km/h.",
    why: "Averages of rates are weighted by time or distance. Equal distances at different speeds spend different amounts of time, so a plain mean over-weights the fast leg.",
    remedy: {
      idea: "Average speed is total distance ÷ total time, not the average of the numbers on the speedometer.",
      steps: [
        "Take equal distances of 120 km each: 2 h at 60, 1 h at 120.",
        "Total 240 km in 3 h → 80 km/h.",
      ],
    },
  },
  {
    id: "m.rate.add-times",
    skill: "unit.rate",
    name: "Adds rates directly",
    statement: "Two workers or two pipes together take the sum of their times.",
    signal: "One pipe fills in 2 h, another in 3 h, so together 5 h.",
    why: "Rates add, times do not. The student is adding durations instead of combining work done per hour.",
    remedy: {
      idea: "Turn each time into a rate per hour, add the rates, then flip back.",
      steps: [
        "1/2 + 1/3 = 5/6 of the tank per hour.",
        "Time = 6/5 h = 1 h 12 min.",
      ],
    },
  },
];

// ---------------------------------------------------------------------------
// Graph helpers
// ---------------------------------------------------------------------------

const skillById = new Map(SKILLS.map((s) => [s.id, s]));
const domainById = new Map(DOMAINS.map((d) => [d.id, d]));
const misconceptionById = new Map(MISCONCEPTIONS.map((m) => [m.id, m]));

export const getSkill = (id) => skillById.get(id) ?? null;
export const getDomain = (id) => domainById.get(id) ?? null;
export const getMisconception = (id) => misconceptionById.get(id) ?? null;

export function misconceptionsOf(skillId) {
  return MISCONCEPTIONS.filter((m) => m.skill === skillId);
}

/** Skills from the root prerequisite down to `skillId`, inclusive. */
export function prereqChain(skillId, seen = new Set()) {
  const skill = getSkill(skillId);
  if (!skill || seen.has(skillId)) return [];
  seen.add(skillId);
  const parents = skill.prereqs.flatMap((p) => prereqChain(p, seen));
  return [...parents, skill];
}

/** Live hypotheses for a diagnosis: the skill's own beliefs, its prerequisites'
 * beliefs, plus the "no stable belief" explanation. */
export function hypothesesFor(skillId) {
  const chain = prereqChain(skillId);
  const own = chain[chain.length - 1];
  const out = [{ id: "none", label: "No stable misconception", kind: "none" }];
  if (own) {
    for (const m of misconceptionsOf(own.id)) {
      out.push({ id: m.id, label: m.name, kind: "own" });
    }
  }
  for (const skill of chain.slice(0, -1)) {
    for (const m of misconceptionsOf(skill.id)) {
      out.push({ id: m.id, label: m.name, kind: "prereq", via: skill.id });
    }
  }
  return out;
}

export function domainOfSkill(skillId) {
  const skill = getSkill(skillId);
  return skill ? getDomain(skill.domain) : null;
}

export const ALL_MISCONCEPTION_IDS = MISCONCEPTIONS.map((m) => m.id);
