import { fracHTML } from "../../engine/templates.js";
import { BENCHMARK_SNAPSHOT } from "../../engine/student.js";

const SAMPLES = [
  {
    id: "frac",
    kicker: "Fractions · addition",
    work: `${fracHTML(1, 2)} + ${fracHTML(1, 3)} = <s>${fracHTML(2, 5)}</s>`,
    hint: "Two fifths is smaller than a half. Something else is going on.",
  },
  {
    id: "dist",
    kicker: "Algebra · distribution",
    work: `2(x + 3) = <s>2x + 3</s>`,
    hint: "The bracket lost a term on the way out.",
  },
  {
    id: "pct",
    kicker: "Percent · reverse",
    work: `25% off → <s>$100</s>`,
    hint: "Adding the discount back uses the wrong base.",
  },
];

export function render() {
  return `
  <section class="hero">
    <div class="wrap hero-grid">
      <div>
        <div class="eyebrow">GenHacks 2026 · AI, agentic systems &amp; dev tools</div>
        <h1>Don’t review the right answers.<br /><em>Interrogate the wrong ones.</em></h1>
        <p class="lead">
          Mender is a study agent that starts where learning actually breaks — the mistake.
          Show it what you got wrong and it asks the questions that split the possible causes,
          names the belief underneath, then schedules the retrieval that removes it.
        </p>
        <div class="hero-actions">
          <a class="btn btn--accent" href="#/capture">Diagnose a mistake <span class="arrow">→</span></a>
          <a class="btn btn--ghost" href="#/demo"><span class="play-dot" aria-hidden="true"></span>Watch a diagnosis</a>
        </div>
        <p class="hero-note">NO ACCOUNT · NO API KEY · EVERYTHING STAYS IN THIS TAB</p>
        <p class="hero-proof">
          <a href="#/lab"><b>${Math.round(BENCHMARK_SNAPSHOT.rate * 100)}%</b> of ${BENCHMARK_SNAPSHOT.tests} simulated diagnoses
          recovered the planted belief</a> — run it yourself, in the page.
        </p>
      </div>

      <aside class="demo-card" aria-label="Example diagnosis">
        <div class="demo-card-top"><span>Diagnosis · live</span><span>probe 3 / 5</span></div>
        <div class="demo-q">${fracHTML(1, 2)} + ${fracHTML(1, 3)} = ?</div>
        <div class="demo-answer">
          <div class="row"><span>Your answer</span><b class="bad">2/5</b></div>
          <div class="row"><span>Correct</span><b class="good">5/6</b></div>
        </div>
        <div class="demo-beliefs">
          <div class="demo-belief is-top">
            <div><span>Adds across</span><div class="track"><div class="fill" style="animation-delay:.1s;width:71%"></div></div></div>
            <span class="pct">71%</span>
          </div>
          <div class="demo-belief">
            <div><span>One-off slip</span><div class="track"><div class="fill" style="animation-delay:.25s;width:18%"></div></div></div>
            <span class="pct">18%</span>
          </div>
          <div class="demo-belief">
            <div><span>Keeps one denominator</span><div class="track"><div class="fill" style="animation-delay:.4s;width:11%"></div></div></div>
            <span class="pct">11%</span>
          </div>
        </div>
        <p class="demo-verdict">
          <b>Cause:</b> “add the tops, add the bottoms” — a rule for same-size parts, applied to different ones.
        </p>
      </aside>
    </div>
  </section>

  <section class="section">
    <div class="wrap">
      <div class="section-head">
        <h2>Start from a real mistake</h2>
        <span class="section-num">01 / SAMPLES</span>
      </div>
      <div class="samples">
        ${SAMPLES.map(
          (s) => `<a class="sample" href="#/capture?sample=${s.id}">
            <span class="kicker">${s.kicker}</span>
            <span class="go">↗</span>
            <span class="work">${s.work}</span>
            <span class="hint">${s.hint}</span>
          </a>`,
        ).join("")}
      </div>
      <p style="margin-top:18px;color:var(--ink-3);font-size:.85rem">
        Or paste your own on the <a href="#/capture">diagnosis page</a> — the scanner recognises a handful of error shapes and says so when it does not.
        Prefer to watch first? <a href="#/demo">A simulated student takes a diagnosis</a>, question by question.
      </p>
    </div>
  </section>

  <section class="section">
    <div class="wrap">
      <div class="section-head">
        <h2>Five questions, not fifty</h2>
        <span class="section-num">02 / THE LOOP</span>
      </div>
      <div class="steps">
        <div class="step">
          <span class="n">STEP 01</span>
          <h3>Show it the mistake</h3>
          <p>Question, your answer, the right one. Or pick a sample. The scanner looks for a known error shape and seeds the diagnosis; if it finds nothing, the agent starts blind.</p>
        </div>
        <div class="step">
          <span class="n">STEP 02</span>
          <h3>Answer what splits the causes</h3>
          <p>Each question is chosen for information gain: the one whose answer most reduces uncertainty between the remaining explanations. It can step back into a prerequisite topic when the evidence points there.</p>
        </div>
        <div class="step">
          <span class="n">STEP 03</span>
          <h3>Leave with a belief, not a score</h3>
          <p>You get the misconception by name, the road it sits on, a repair written against that belief, and a spaced retrieval plan whose items are generated to catch it again.</p>
        </div>
      </div>
    </div>
  </section>

  <section class="section">
    <div class="wrap split">
      <div>
        <div class="eyebrow">Why this is different</div>
        <h2>A quiz tells you that you were wrong.<br /> This tells you <em>how</em> you are wrong.</h2>
        <p style="color:var(--ink-2)">
          Most practice tools count correct answers, which is a measurement of the symptom.
          Mender treats the answer choice as evidence about a cause, and keeps a probability
          over beliefs rather than a tally of points.
        </p>
        <p style="color:var(--ink-2)">
          The result is a session that reads like a careful tutor: it narrows, it checks,
          it changes its mind, and it can end three topics behind the question you brought.
        </p>
        <a class="link-quiet" href="#/method">Read the method, formulas included →</a>
      </div>
      <ul class="fact-list">
        <li><span class="tick">✓</span><div><b>Every wrong option is a hypothesis.</b> Choosing it updates the belief state instead of merely costing a mark.</div></li>
        <li><span class="tick">✓</span><div><b>It walks the prerequisite graph.</b> A fraction-sum error can be diagnosed as an equivalence belief two steps back.</div></li>
        <li><span class="tick">✓</span><div><b>It tests before it concludes.</b> “Just a slip” is only allowed once every belief still carrying weight has faced a question that could show it.</div></li>
        <li><span class="tick">✓</span><div><b>Practice items are generated against your cause.</b> Distractors are aimed at the exact belief, so guessing cannot hide it.</div></li>
        <li><span class="tick">✓</span><div><b>Calibration is measured.</b> Being certain and wrong is tracked separately from being unsure and right.</div></li>
        <li><span class="tick">✓</span><div><b>No server, no account, no key.</b> The whole instrument is static files; the agent is arithmetic, not a rented model.</div></li>
      </ul>
    </div>
  </section>

  <section class="section">
    <div class="wrap">
      <div class="card" style="display:flex;justify-content:space-between;align-items:center;gap:24px;flex-wrap:wrap">
        <div>
          <div class="eyebrow" style="margin-bottom:8px">Ready when you are</div>
          <h2 style="margin:0;font-size:1.7rem">Bring one wrong answer.</h2>
        </div>
        <a class="btn btn--accent" href="#/capture">Start a diagnosis <span class="arrow">→</span></a>
      </div>
    </div>
  </section>`;
}

export function mount() {}
