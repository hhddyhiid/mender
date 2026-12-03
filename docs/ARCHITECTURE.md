# Architecture

Mender is a static site with no build step and no server. Everything interesting
happens in one browser tab, in pure functions that also run in Node for the tests.
This document is the map: what each module owns, how a session flows through them,
and the invariants that keep the whole thing honest.

```
                     ┌──────────────────────────────────────────────┐
   student's mistake │  app/ui/views/capture.js                     │
   (question, answer,│  scanner: app/engine/mistake.js              │
    right answer)    └───────────────┬──────────────────────────────┘
                                     │ pending {skillId, hint}
                                     ▼
   ┌──────────────────────────────────────────────────────────────────────┐
   │ app/engine/diagnose.js            the agent loop                    │
   │                                                                    │
   │  createSession ──► hypotheses + prior  (curriculum.js)             │
   │       │                                                            │
   │       ▼                                                            │
   │  nextProbe ──► candidate items (templates.js, prerequisite chain)  │
   │       │        scored by expectedInformationGain (belief.js)       │
   │       │        + coverage of untested beliefs                      │
   │       ▼                                                            │
   │  answerProbe ──► posterior update, reflection line, stop rule      │
   │       │                                                            │
   │       ▼                                                            │
   │  buildVerdict ──► belief, probability, evidence, root cause, repair│
   └───────┬────────────────────────────────────────────────────────────┘
           │ verdict + session
           ├───────────────► app/engine/state.js   record answers/sessions (localStorage)
           ├───────────────► app/engine/report.js  Markdown report (download / print)
           └───────────────► app/engine/schedule.js  retrieval plan for today

   Independent of any one student:
     app/engine/student.js  simulated students → the benchmark in #/lab and the tests
```

## Modules

| Module | Owns | Never does |
|---|---|---|
| `engine/curriculum.js` | 10 skills in a prerequisite DAG, 18 named misconceptions with statement, signal, why, and a repair | no probabilities |
| `engine/templates.js` | 14 seeded item generators; every distractor tagged with the belief that produces it | no DOM, no state |
| `engine/belief.js` | likelihoods, posterior, entropy, expected information gain | no session policy |
| `engine/diagnose.js` | session state, probe selection, stopping rule, verdict, root-cause chain | no rendering |
| `engine/student.js` | simulated student + benchmark over all beliefs | writes nothing |
| `engine/mastery.js` | logit ability, forgetting curve, retention | no scheduling |
| `engine/schedule.js` | today's plan and its reasons | no UI text beyond reasons |
| `engine/state.js` | localStorage schema, import/export, calibration | no diagnosis |
| `engine/report.js` | a diagnosis as Markdown | no DOM beyond the download helper |
| `engine/mistake.js` | pattern scan of the submitted mistake | no guessing when it cannot match |
| `ui/views/*` | one route each: home, capture, diagnose, plan, progress, method, demo, lab | no model logic |
| `ui/charts.js`, `ui/practice.js` | inline SVG charts, the practice sheet | no global state |

## A session, step by step

1. **Capture** gets `{question, answer, correct}`. The scanner may return a skill and a
   starting belief; if it does not, the student picks the topic and the agent starts blind.
2. **`createSession`** builds the hypothesis list from the skill's own misconceptions plus
   every misconception in its prerequisite chain, and a prior (roughly uniform, `none`
   slightly favoured, the scanner's hint ×4).
3. **`nextProbe`** builds candidate items from every template in the chain, drops what was
   already asked, and scores each one. The score is expected information gain in bits, plus
   a coverage term while `none` is leading (see “Two rules that matter”).
4. **`answerProbe`** updates the posterior, writes a one-sentence reflection from the chosen
   option's tag, marks every belief the item could show as *tested*, and asks the stopping
   rule whether the diagnosis is finished.
5. **`buildVerdict`** names the leader, its probability, the evidence trail, the prerequisite
   path, and the repair written against the belief. A slip verdict says what was ruled out.
6. **The UI** renders the transcript, the belief bars, and the verdict; the plan and the
   record are written through `state.js`. The report can be saved as Markdown.

## Two rules that matter (and why)

Both were added after the benchmark showed the agent missing real causes.

**An item that cannot express a belief is not evidence against it.** Early likelihoods
punished a belief on every correct answer, including items where that belief had no distractor
to choose. A student who holds “add the rates” but answered three unrelated questions correctly
was written off as a slip. Now `likelihoods()` gives an item the no-belief profile for any
hypothesis that no option of that item is tagged with: an item that could not have shown the
belief is silent about it.

**“Nothing stable” is a claim about absence, so it needs coverage.** While `none` is the
leading explanation, the agent does not simply maximise gain; it first asks the question that
tests the most probable belief it has not tested yet. Without this, information gain is happy to
ask three comfortable questions and miss the single item family that could have caught the cause.
The rule is visible in the UI (“the most probable cause not yet tested is …”) and in the
verdict's confidence.

## Invariants

- **Determinism.** Every item and every simulation is a pure function of a seed. The same seed
  replays the same session, in the browser and in Node.
- **No network at runtime.** No `fetch`, no XHR, no websocket, no third-party asset. Asserted by
  `tests/app.test.js`.
- **Every belief is reachable.** Each misconception appears as a distractor tag in at least one
  item template; `tests/student.test.js` fails if a belief cannot be recovered from its own topic.
- **The published number is computed.** `BENCHMARK_SNAPSHOT` is asserted against a live run, so
  the copy cannot drift from the engine.
- **The offline cache is complete.** Every module under `app/` and every asset in `index.html`
  is in the service worker's list; the test fails on a missing or stale entry.

## Why no framework and no model

A diagnostic policy is arithmetic over an explicit hypothesis space. It is deterministic,
inspectable, free, and reproducible — and it can be tested without a browser. A language model
would add latency, cost, and a failure mode that cannot be unit-tested, while making the
interesting part (which question next?) less explainable, not more.

## Deployment

`deploy.py` (outside the repository, in the submission workspace) copies the tree to the static
host under a freshly named `app-<stamp>/` directory so a CDN cannot serve a stale module graph,
adds a version query to the stylesheet, rewrites the service-worker asset list, and keeps the
previous build as `mender.prev`. `sw.js` uses network-first with a cache fallback, so a new
build is picked up on the next visit and the app still opens offline.
