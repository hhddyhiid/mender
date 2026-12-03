# Mender — technical notes

This document is the longer version of the “How it thinks” page: the model, the numbers, the
decisions that were not obvious, and what was deliberately left out.

## 1. The problem Mender takes seriously

A red mark tells a student that an answer was wrong. It does not tell them which belief produced
it. The same wrong answer can come from at least four different places:

1. a **misconception** that is stable and will reproduce,
2. a **prerequisite gap** — the belief is not in this topic at all,
3. a **procedural slip** under time pressure,
4. **guessing**.

Practice tools usually respond with more items on the same topic. That treats all four the same.
Mender's wager is that a short, adaptive interrogation can separate them, and that the separation
is worth more than another ten questions.

## 2. The hypothesis space

For a mistake in skill *s*, the live hypotheses are:

- the misconceptions attached to *s*,
- the misconceptions attached to every prerequisite of *s* (recursively),
- `none`: no stable misconception; a slip or a guess.

Example: a mistake in *adding fractions* yields hypotheses

```
none
m.add.across          ("add the tops and the bottoms")
m.add.keep-denom      ("add the tops, keep one bottom")
m.equiv.one-part      ("scale only the numerator")     ← prerequisite: equivalence
m.equiv.add-one       ("add the same number top and bottom")
```

The prerequisite beliefs are not decoration. In simulation, a student who holds the equivalence
belief answers addition items correctly (their error does not trigger), and the only way to find
the cause is to probe equivalence. The agent does exactly that when the evidence points there.

## 3. Likelihood model

For each item, each option carries zero or more tags naming the misconception that would produce
it. The likelihood of the observed choice *c* under hypothesis *h* is defined per option and then
normalised over the item's options:

| situation | weight |
|---|---|
| option tagged with *h* | 0.62 |
| correct option, under a misconception *h* | 0.08 |
| option tagged with a different misconception | 0.05 |
| untagged option (arithmetic slip), under *h* | 0.12 |
| correct option, under `none` | 0.78 |
| tagged option, under `none` | 0.07 |
| untagged option, under `none` | 0.11 |

An item that offers no option tagged with *h* cannot show *h*, so it is scored with the `none`
profile for that hypothesis: the student who holds the belief answers it like anyone else. Without
this rule every unrelated correct answer counted as evidence against a belief that was never on
the table, and a diagnosis decayed simply by asking more questions.

Then `P(h | c) ∝ P(h) · P(c | h)`. Priors are near uniform (1.4 for `none`), and a mistake the
student actually submitted multiplies its matching belief by 4. The boost is deliberately modest:
it should shape the first question, not answer it.

The numbers are not fitted; they are a prior over how students behave, chosen so that:

- one tagged answer is strong but not conclusive evidence (≈ 55–65%),
- two consistent tagged answers settle it (≈ 90%+),
- a correct answer under a misconception barely moves that misconception (0.08), because
  holding a belief does not prevent occasional correct answers,
- a chain of conflicting signatures collapses the belief rather than forcing a diagnosis.

## 4. Question policy

Candidates are generated from every template in the prerequisite chain (three draws each, with
repeats by prompt removed). For each candidate:

```
H(p)      = −Σ pᵢ log₂ pᵢ
P(c)      = Σ_h P(h) · P(c | h)
IG(item)  = H(before) − Σ_c P(c) · H(after | c)
```

The agent asks the item with the largest score, excluding items already asked. The first probe is
restricted to the skill of the mistake — asking an equivalence question before acknowledging the
addition error would feel like a non sequitur. From the second probe onward, stepping back is
allowed and is announced in the UI (“Stepping back to equivalent fractions — I suspect a belief
from there is doing the damage”).

**Coverage, when the answer is “nothing”.** `none` is a hypothesis like the others, but it is the
only one that asserts an absence, and pure information gain is bad at testing absences: it will
keep asking questions that divide the beliefs with mass while the one belief only a single item
family can express sits untested. So while `none` leads, the agent first asks the question that
tests the most probable belief it has **not** tested yet, and only then returns to gain. The rule
is stated in the UI and is what the benchmark's “adds rates directly” row measures: that belief is
only visible in pipe-filling items, and the agent now asks one before concluding a slip.

Stopping rule (`enoughEvidence`, given the session rather than only the distribution):

- the leader must have faced a question that could have shown it, and — if the leader is `none` —
  every belief still carrying ≥ 5% must have faced one too (else keep going while probes remain);
- then: top posterior ≥ 82%, or a ≥ 45-point lead over the runner-up at ≥ 70%, or
- entropy ≤ 0.45 bits after at least 3 probes,
- and never more than 5 probes.

If no candidate can show an untested belief and no candidate has `IG ≥ 0.02`, the session ends:
more questions would be theatre.

## 5. Item generation

Fourteen templates, each a function of a seeded RNG. Examples:

- **Fraction addition.** Draw two unlike denominators, build the correct reduced sum, and compute
  the “added across” and “kept one denominator” answers from the same numbers.
- **Distribution.** Draw `a` and `b`; the correct expansion is `ax + ab`; the first-term-only
  error is `ax + b`.
- **Reverse percent.** Draw an original price and a discount, compute the sale price, and the
  “add the discount back” answer from the sale price.
- **Rate average.** Two equal distances at chosen speeds whose harmonic mean is an integer.

Seeded generation gives three properties that matter:

1. **No answer bank.** A student cannot memorise the item; the numbers change every session.
2. **Reproducibility.** A session can be replayed exactly from its seed, which is what makes the
   engine testable without a browser.
3. **Diagnostic distractors.** Because each wrong option is computed from a belief, practising
   with them is still diagnostic: a returned signature is evidence, not just a miss.

Templates refuse draws that would produce ambiguous items (two fractions too close to compare,
duplicate option text) and the caller retries. The test suite builds every template across 120
seeds and asserts distinct options, a valid correct index, known tags, and a solution string.

## 6. Mastery and scheduling

Per skill, `θ ∈ [−2.4, 2.4]` (logit), updated Elo-style:

```
p = σ(θ − d)                       d = item difficulty
θ ← θ + k · (outcome − p)           k ≈ 0.5 shrinking with n
stability ← 1.9·stability + 0.8     (correct)   |   0.5·stability (wrong)
retention(t) = 0.5 ^ (days / stability)
current mastery = 0.5·σ(θ) + 0.5·σ(θ)·retention
```

The planner scores each skill by weak current mastery, overdue reviews, decayed retention, and —
the part that matters for a graph — how many weaker topics it blocks:

```
urgency = (1 − current) · 0.7 + max(0, overdueDays) · 0.12 + (1 − retention) · 0.25
        + 0.18 · (# blocked children)
        + 0.5 if diagnosed today
```

Cards carry the reason they exist (“It is the blocker under adding fractions.”), because a plan
that cannot explain itself is just a list.

## 7. Calibration

Each answer stores the stated confidence. The record reports the Brier score

```
Brier = mean((confidence − outcome)²)
```

and draws a reliability diagram over five buckets. With three answers the chart is a single dot;
that is honest. The point is to make “sure and wrong” visible, not to flatter the learner.

## 8. Privacy and security

- Static files; no backend, no analytics, no fonts or scripts from third parties.
- State lives in `localStorage` under `mender.state.v1`; export is a JSON file the user owns.
- A service worker caches the shell for offline use; it only ever handles same-origin GETs.
- The page ships a strict Content-Security-Policy on the demo host (`default-src 'self'`,
  `connect-src` limited to same origin in production).
- No secrets, no keys, no accounts. There is nothing to breach but a student's own answers.

## 9. Accessibility and performance

- Semantic landmarks, one `h1` per route, a skip link, focus-visible outlines, `aria-live`
  announcements for agent replies, `aria-pressed` on options, labelled confidence slider,
  keyboard-operable practice sheet, and focus moved to the content on navigation.
- Colour tokens are asserted against WCAG AA (4.5:1) on both paper backgrounds; filled buttons use
  a darker step of the accent so their label passes.
- Reduced-motion media query disables animation; a `noscript` message explains why scripting is
  required; a web app manifest makes it installable.
- No framework, no dependencies. Charts are inline SVG.

## 10. Testing

`node --test tests/*.test.js` runs 26 tests in five files:

1. curriculum graph integrity and hypothesis construction,
2. template validity over 120 seeds each (distinct options, valid tags, solutions),
3. accessible fraction markup,
4. likelihood normalisation, evidence movement, and the silence of inexpressive items,
5. entropy and information-gain properties (including zero gain when already certain),
6. simulated students for ten planted misconceptions (the original independent simulation),
7. mastery growth and decay,
8. state recording, calibration, export/import round-trip,
9. planner ordering and reasons,
10. the mistake scanner (positives and a negative),
11. import-graph resolution (catches a broken module path that a browser would only show as a
    blank page),
12. the service-worker asset list and that every module is cached,
13. the manifest is installable and its icons exist,
14. no network primitives anywhere under `app/`,
15. accessible names on buttons and images, one `h1` per route, skip link, language, noscript,
16. WCAG AA contrast for every text colour token,
17. the report carries belief, evidence, repair and plan, and a slip report does not invent one,
18. **the benchmark**: all 18 beliefs recovered from their own topic at ≥ 90% (in practice 99%+),
    and the published snapshot matches a live run.

The import-graph test exists because of a real failure during development: a wrong relative path
in a view produced a blank page with no console error we could see from the tooling. That is now
a test.

## 11. What was cut, and why

- **LLM-generated explanations.** Tempting, but a model that is not there cannot fail, cost money,
  or hallucinate a diagnosis. The interesting intelligence is the policy, not the prose.
- **Free-text answer grading.** Needs a model or a parser per topic; the scanner handles structured
  mistakes and says when it cannot.
- **A larger curriculum.** Breadth would dilute the graph. Ten skills, eighteen beliefs, all
  verified by hand against real student errors.
- **Accounts and sync.** A hackathon demo does not need a backend, and the privacy story is better
  without one.

## 12. If this continued

- Teacher authoring format for skills and misconception templates; a class view aggregating the
  atlas (“nine students share this belief”) — the most useful thing a teacher could see.
- Multi-skill sessions: one mistake can implicate two chains; a joint posterior is the natural
  generalisation.
- Confidence calibration as an objective in probe selection: ask the item whose outcome most
  surprises the student's self-model.
