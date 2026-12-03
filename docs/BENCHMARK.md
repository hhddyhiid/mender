# Benchmark: does the diagnosis recover the cause?

A diagnostic agent can look clever and still be wrong. The only way to say something checkable
about it is to plant a known cause and see whether the agent finds it without being told.

## Method

`app/engine/student.js` defines a simulated student who holds exactly one named misconception:

- when an item offers an option tagged with that belief, the student takes it (a belief that
  applies produces its signature);
- when the item cannot express the belief, the student answers correctly 75% of the time and
  otherwise picks a wrong option uniformly (a real student is noisy);
- the student also states a confidence of 70% for every answer, which is what feeds calibration.

The agent is given only the topic of the mistake — never the belief, never a hint. A run counts as
**recovered** when the final verdict names exactly the planted belief.

The benchmark runs `benchmark({seeds: 8})`: every belief, eight students, 144 diagnoses. It is
computed live on the `#/lab` page and asserted in `tests/student.test.js` against the number in
`BENCHMARK_SNAPSHOT`, so the copy on the home page cannot drift from the engine.

## Result (8 students per belief)

Overall **143 / 144 = 99.3%**, mean **2.12 probes** per diagnosis (budget five), 17 of 18 beliefs
recovered every time.

| Belief | Topic | Recovered | Mean probes |
|---|---|---|---|
| Changes the base midway | Percent change | 7/8 (88%) | 3.0 |
| Scales only the top | Equivalent fractions | 8/8 (100%) | 2.0 |
| Adds the same number | Equivalent fractions | 8/8 (100%) | 2.0 |
| Adds across | Adding fractions | 8/8 (100%) | 2.0 |
| Keeps one denominator | Adding fractions | 8/8 (100%) | 2.0 |
| Compares the numbers, not the shares | Comparing fractions | 8/8 (100%) | 2.0 |
| Adds when multiplying | Multiplying fractions | 8/8 (100%) | 2.0 |
| Cross-multiplies | Multiplying fractions | 8/8 (100%) | 2.0 |
| Moves terms unchanged | Solving linear equations | 8/8 (100%) | 2.0 |
| Changes one side | Solving linear equations | 8/8 (100%) | 2.0 |
| Multiplies only the first term | Distribution & signs | 8/8 (100%) | 2.0 |
| Drops the sign inside | Distribution & signs | 8/8 (100%) | 2.0 |
| Multiplies by the percent | Percent change | 8/8 (100%) | 2.0 |
| Reverses on the wrong base | Reverse percentages | 8/8 (100%) | 2.0 |
| Flips the conversion factor | Unit conversion | 8/8 (100%) | 2.0 |
| Converts one unit only | Unit conversion | 8/8 (100%) | 2.0 |
| Averages the speeds | Rates & averages | 8/8 (100%) | 2.1 |
| Adds rates directly | Rates & averages | 8/8 (100%) | 3.0 |

With 20 students per belief (360 diagnoses) the rate is 99.7%.

The one miss is instructive rather than hidden: in the “changes the base midway” case a student
who does *not* hold the belief can still pick the same distractor twice by noise, which is
indistinguishable from holding it. The benchmark reports what happened instead of tuning the
simulation until the number is round.

## What this measures

- The policy can separate the beliefs it knows about, from answer choices alone.
- The prerequisite jump is real: several beliefs are only visible in another topic's items.
- The coverage rule works: a belief that only one item family can express is still found.
- The numbers are reproducible: same seeds, same runs, in Node and in the browser.

## What it does not measure

- Whether a real student's mistake has a single cause (often it has two).
- Whether students accept the repair, or whether the practice queue changes what they remember a
  month later.
- Whether the item wording is clear to a 13-year-old.
- Anything about teaching quality.

Those need real students, consent, and a study. This is a twenty-minute instrument, not a trial,
and the page says so.

## Reproduce

```bash
node --test tests/student.test.js        # includes the published numbers
node -e 'import("./app/engine/student.js").then(m => console.log(m.benchmark({seeds: 8})))'
```

Or open `#/lab` and change the number of students.
