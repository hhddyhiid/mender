# Mender

**Don't review the right answers. Interrogate the wrong ones.**

Mender is a diagnostic study agent. A student brings one wrong answer; Mender asks up to five
questions chosen to split the possible causes, names the misconception underneath — sometimes in
a prerequisite topic, not the one where the mistake appeared — writes a repair against that belief,
and schedules generated retrieval practice aimed at it.

- **Live demo:** <https://check.amerb.com/mender/>
- **Watch it diagnose (30 seconds, no typing):** <https://check.amerb.com/mender/#/demo>
- **Run the benchmark in the page:** <https://check.amerb.com/mender/#/lab>
- GenHacks 2026 · Track: **AI, Agentic Systems, Cybersecurity & Dev Tools**
- No account, no API key, no server calls. Everything runs in the browser tab, and it works offline.

![Mender home](docs/img/home.png)

## Three ways to see it work

| | |
|---|---|
| **[Watch a diagnosis](https://check.amerb.com/mender/#/demo)** | A simulated student brings `1/2 + 1/3 = 2/5`. Two probes later the agent names a belief that lives in *equivalent fractions*, not in addition. Every step shows why the next question was chosen. |
| **[Run the benchmark](https://check.amerb.com/mender/#/lab)** | 18 named beliefs × 8 simulated students, computed in your tab: **99% of diagnoses recover the planted belief**, in a mean of 2.1 questions. |
| **[Bring your own mistake](https://check.amerb.com/mender/#/capture)** | Three fields, then answer as you would in class — including how sure you are. |

![A diagnosis being watched](docs/img/demo.png)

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
6. **Keep it.** Save the diagnosis as a Markdown report or print it — for the student tomorrow, or
   for a teacher who never saw the session.

![Verdict](docs/img/verdict.png)

## How it works

```
mistake ──► scanner ──► hypotheses (own + prerequisites) ──► probe selection
                                                              │  information gain
                                                              │  + coverage of untested beliefs
                                                              ▼
                    verdict ◄── posterior update ◄── answer (choice + confidence)
                       │
                       ├── repair written against the belief
                       ├── retrieval plan (decayed mastery × blocked children)
                       └── report (Markdown) and record (localStorage)
```

- `app/engine/` — pure functions, no DOM:
  - `curriculum.js` — 10 skills in a prerequisite DAG, 18 named misconceptions.
  - `templates.js` — 14 seeded item generators; every wrong option is tagged with the
    misconception that would produce it.
  - `belief.js` — likelihood model, posterior updates, entropy, expected information gain.
  - `diagnose.js` — the agent loop: probe selection, coverage rule, stopping rule, verdict,
    root-cause chain.
  - `student.js` — simulated students and the benchmark shared by the app and the tests.
  - `mastery.js` / `schedule.js` — ability estimate, forgetting curve, planner.
  - `state.js` / `report.js` — localStorage, import/export, calibration; the diagnosis as Markdown.
  - `mistake.js` — the scanner that reads the submitted mistake.
- `app/ui/` — the views, hand-rolled SVG charts, practice sheet, and the demo/benchmark pages.
- `tests/` — Node test runner, 26 tests; see [docs/BENCHMARK.md](docs/BENCHMARK.md).

More: [architecture](docs/ARCHITECTURE.md) · [technical notes](docs/METHOD.md) ·
[threat model](docs/THREAT-MODEL.md) · [benchmark](docs/BENCHMARK.md).

## Design notes

- **No LLM at runtime.** The intelligence is a Bayesian diagnostic policy over a small,
  inspectable model: deterministic, offline, free, and reproducible. An LLM is not needed to
  ask a good next question when the hypothesis space is explicit.
- **The prerequisite graph is the point.** A fraction-sum error can be caused by an equivalence
  belief two topics back. Mender treats prerequisite beliefs as live hypotheses and can spend a
  probe there — and says so.
- **Diagnostic distractors.** Wrong options are computed from the same parameters as the right
  one, so each carries a signature. That is what makes both probing and practice informative.
- **An item that cannot show a belief is not evidence against it.** Likelihoods for beliefs the
  item cannot express fall back to the no-belief profile, so unrelated correct answers do not
  quietly erase a cause.
- **"Nothing stable" needs coverage.** While a slip is the leading explanation, the agent tests
  the most probable belief it has not tested yet. A diagnosis of absence has to look first.
- **Calibration over accuracy.** Being certain and wrong is recorded separately from being unsure
  and right.

## Engineering evidence

| | |
|---|---|
| Tests | `node --test tests/*.test.js` — **26 tests, all green**: engine, simulation, report, no-network, offline cache, manifest, accessibility, contrast |
| Diagnosis quality | **143/144 (99.3%)** of simulated diagnoses recover the planted belief; mean 2.12 probes; 20 seeds/belief → 99.7% |
| Size | 242 KB uncompressed, **79 KB gzipped**, including HTML, CSS, all modules, manifest and icons |
| Runtime | Zero dependencies, no build step, no framework, no network requests after load |
| Offline | Service worker with network-first caching; the app opens with the network off, and installs as a PWA |
| Privacy | Answers never leave the tab; export is a file you own; [threat model](docs/THREAT-MODEL.md) |
| Accessibility | One `h1` per route, skip link, focus moved on navigation, `aria-live` agent replies, keyboard-only flow, WCAG AA contrast asserted in tests, reduced motion respected |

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

## Limits

Ten skills and eighteen beliefs are a proof of a method, not a curriculum. The scanner handles a
handful of error shapes; free-text grading is out of scope. The benchmark measures recovery of a
known cause under a simulated student — not how real students behave, and not whether the repair
changes what they remember a month later. It is a twenty-minute instrument for after the red mark,
not a replacement for a teacher.

## AI disclosure

See [docs/AI-DISCLOSURE.md](docs/AI-DISCLOSURE.md). In short: AI tools were used to build the
project; the running app calls no AI model and no external service.

## Licence

MIT. See [LICENSE](LICENSE).
