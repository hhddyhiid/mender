import { fracHTML } from "../engine/templates.js";

/** The three mistakes that open the demo. Kept in one place so the home cards,
 *  the capture prefill, and the demo script cannot drift apart. */
export const SAMPLES = [
  {
    id: "frac",
    kicker: "Fractions · addition",
    work: `${fracHTML(1, 2)} + ${fracHTML(1, 3)} = <s>${fracHTML(2, 5)}</s>`,
    hint: "Two fifths is smaller than a half. Something else is going on.",
    question: "1/2 + 1/3",
    answer: "2/5",
    correct: "5/6",
  },
  {
    id: "dist",
    kicker: "Algebra · distribution",
    work: `2(x + 3) = <s>2x + 3</s>`,
    hint: "The bracket lost a term on the way out.",
    question: "Expand 2(x + 3)",
    answer: "2x + 3",
    correct: "2x + 6",
  },
  {
    id: "pct",
    kicker: "Percent · reverse",
    work: `25% off → <s>$100</s>`,
    hint: "Adding the discount back uses the wrong base.",
    question: "A bag is 25% off and costs $80. What was the original price?",
    answer: "$100",
    correct: "$106.67",
  },
];

export const sampleById = (id) => SAMPLES.find((s) => s.id === id) ?? null;
