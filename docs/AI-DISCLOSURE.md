# AI tool disclosure

GenHacks permits AI tools when they are disclosed. Here is the honest account.

## What was used

- **AI coding assistant (LLM-based agent).** Most of the implementation — the diagnostic engine,
  item generators, planner, UI, styles and tests — was written by an AI assistant working from the
  entrant's direction. The assistant also ran the deployment and the review passes.
- **The entrant's role.** Set the concept and the target user, chose the track against the judging
  criteria, decided the product scope and the visual direction, reviewed each iteration, tested the
  app on a phone, and approved what shipped.
- **No other AI services** were used to generate images, audio or video. There are no stock or
  generated images in the project; every visual is CSS and hand-written inline SVG.

## What the running project does

**Mender does not call any AI model or any external service at runtime.** Every judgement it makes
— the belief update, the choice of the next question, the verdict, the practice plan — is
deterministic arithmetic over a small, readable model that ships with the page. It runs offline,
costs nothing to operate, and produces the same result twice from the same seed.

This is a deliberate design choice, not a limitation of the environment: a diagnostic policy over
an explicit hypothesis space does not need a language model, and keeping the model out means the
app has no key to leak, no per-request cost, no latency, and no hallucinated diagnosis.

## Code provenance

- All source is in this repository and was executed and tested before submission: `node --test
  tests/*.test.js` (26 tests, including simulated students for every planted misconception, a
  report check, and the no-network/offline/accessibility checks).
- The UI was exercised in a real browser across the full flow: sample → five probes → verdict →
  plan → practice → progress, the demo and the benchmark pages, on desktop and mobile widths.
- AI tools were also used for the review passes (blind scoring against the hackathon's criteria)
  and for the demo video script; that review is described in the submission notes, not hidden.
- Third-party libraries: none. No framework, no build step, no CDN.

## Honesty about limits

The curriculum is small on purpose (ten skills, eighteen beliefs) and the scanner only recognises
structured error shapes. The app says so in its own interface. Nothing in the demo is mocked:
the probability bars, the item generation, the mastery numbers and the plan are computed from the
answers actually given in the session.

_Last updated: 3 December 2026._
