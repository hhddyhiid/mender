# Mender

**Don't review the right answers. Interrogate the wrong ones.**

Mender is a diagnostic study agent. A student brings one wrong answer; Mender asks up to five
questions chosen to split the possible causes, names the misconception underneath — sometimes
in a prerequisite topic, not the one where the mistake appeared — writes a repair against that
belief, and schedules generated retrieval practice aimed at it.

- Live demo: <https://check.amerb.com/mender/>
- GenHacks 2026 · Track: **AI, Agentic Systems, Cybersecurity & Dev Tools**
- No account, no API key, no server calls. Everything runs in the browser tab.

## What it does

1. **Capture.** Paste the question, your answer and the right answer (or pick a sample). A small
   pattern scanner recognises common error shapes and seeds the diagnosis; when it cannot, the
   agent starts blind and probes.
2. **Diagnose.** Mender keeps a probability distribution over explanations — the skill's own
   misconceptions, its prerequisites', and a plain slip. Each answer (with a confidence rating)
   updates that distribution. The next question is the one with the highest expected information
   gain, so the conversation narrows instead of wandering.
3. **Verdict.** The leading belief by name, its probability, the evidence trail, the prerequisite
   chain that leads to it, and a repair written against the belief rather than the arithmetic.
4. **Plan.** A spaced retrieval queue ordered by decayed mastery and what each skill is blocking.
   Items are generated fresh, with distractors aimed at the diagnosed belief, so remembering a
   previous answer cannot fake recall.
5. **Progress.** Mastery vs. retention, a misconception atlas, and a calibration curve from the
   confidence ratings (Brier score).

## How it works

- `app/engine/` — pure functions, no DOM:
  - `curriculum.js` — 10 skills in a prerequisite DAG, 18 named misconceptions.
  - `templates.js` — ten seeded item generators; every wrong option is tagged with the
    misconception that would produce it.
  - `belief.js` — likelihood model, posterior updates, entropy, expected information gain.
  - `diagnose.js` — the agent loop: probe selection, stopping rule, verdict, root-cause chain.
  - `mastery.js` — logit ability estimate, forgetting curve, retention.
  - `schedule.js` — the planner.
  - `state.js` — localStorage state, answer log, calibration, import/export.
  - `mistake.js` — the scanner that reads the submitted mistake.
- `app/ui/` — the views, hand-rolled SVG charts, practice sheet.
- `tests/` — Node test runner; 12 groups, including simulated students for every planted
  misconception and an import-graph check.

## Run locally

No dependencies, no build step. ES modules need a server (not `file://`):

```bash
python3 -m http.server 8080
# open http://localhost:8080
```

Tests:

```bash
node --test tests/*.test.js
```

## Design notes

- **No LLM at runtime.** The intelligence is a Bayesian diagnostic policy over a small,
  inspectable model: deterministic, offline, free, and reproducible. An LLM is not needed to
  ask a good next question when the hypothesis space is explicit.
- **The prerequisite graph is the point.** A fraction-sum error can be caused by an equivalence
  belief two topics back. Mender treats prerequisite beliefs as live hypotheses and can spend a
  probe there.
- **Diagnostic distractors.** Wrong options are computed from the same parameters as the right
  one, so each carries a signature. That is what makes both probing and practice informative.
- **Calibration over accuracy.** Being certain and wrong is recorded separately from being unsure
  and right.

## Limits

Ten skills and eighteen beliefs are a proof of a method, not a curriculum. The scanner handles a
handful of error shapes; free-text grading is out of scope. It is a twenty-minute instrument for
after the red mark, not a replacement for a teacher.

## AI disclosure

See [docs/AI-DISCLOSURE.md](docs/AI-DISCLOSURE.md). In short: AI tools were used to build the
project; the running app calls no AI model and no external service.

## Licence

MIT. See [LICENSE](LICENSE).
