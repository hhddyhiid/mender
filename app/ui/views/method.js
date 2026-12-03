export function render() {
  return `<div class="page">
    <div class="wrap">
      <div class="page-head">
        <div>
          <div class="eyebrow">Method</div>
          <h1>How it thinks</h1>
          <p>A small, legible instrument: probability over beliefs, questions chosen for information, and a memory model that decides what to revisit. No model is called at runtime.</p>
        </div>
        <span class="chip">10 skills · 18 beliefs · <a class="chip-link" href="#/lab">99% recovered</a></span>
      </div>

      <div class="prose">
        <h2>The loop</h2>
        <p>
          Mender is an agent in the plain sense: it perceives an answer and a confidence rating,
          keeps a state of belief about the cause, chooses an action that changes that state,
          and stops when the state is decided enough to act on. The loop is four functions.
        </p>

        <div class="arch">
          <div><b>Perceive</b>The chosen option, not just its correctness. Each option carries a tag naming the misconception that would produce it.</div>
          <div><b>Believe</b>A probability distribution across the skill's misconceptions, its prerequisites' misconceptions, and a plain slip.</div>
          <div><b>Choose</b>The next item with the highest expected information gain; on the first probe, restricted to the topic of the mistake.</div>
          <div><b>Act</b>Ask, then name the cause, write a repair, and schedule generated retrieval.</div>
        </div>

        <h2>1 · The belief update</h2>
        <p>
          Each hypothesis <em>h</em> has a likelihood of producing the observed choice <em>c</em>.
          A choice tagged with the hypothesis is very likely under it (0.62); the correct answer is
          unlikely (0.08); another misconception's signature is unlikely (0.05); an untagged
          arithmetic slip is possible (0.12). Under "no stable belief", the correct answer is
          expected (0.78) and any tagged error is surprising. An item that offers no option this
          belief would produce is scored with the no-belief profile: it cannot show the belief, so
          it is not evidence against it.
        </p>
        <div class="formula">P(h | c) ∝ P(h) · P(c | h)<br />P(c | h) normalised over the item's four options</div>
        <p>
          Priors start near uniform. A mistake the student has already shown boosts its matching
          hypothesis by a factor of four — evidence before the first question, never certainty.
        </p>

        <h2>2 · The question policy</h2>
        <p>
          The agent does not follow a fixed script. For each candidate item it computes the
          expected reduction in uncertainty and asks the best one.
        </p>
        <div class="formula">H(p) = −Σ pᵢ log₂ pᵢ<br />IG(item) = H(before) − Σ_c P(c) · H(after | c)</div>
        <p>
          Candidates are generated from every skill in the prerequisite chain, so a fraction-sum
          mistake can be interrogated with an equivalence question if that is where the belief
          lives. The first probe stays on the mistaken topic; later probes may step back.
        </p>
        <p>
          Information gain alone has a blind spot: while “nothing stable” is leading, it will keep
          dividing the beliefs that have mass and never ask the one question that could reveal a
          cause only that item can express. So while a slip is the leading explanation the agent
          first tests the most probable belief it has not tested yet. A claim of absence has to
          look before it can be made.
        </p>
        <p>
          The session ends at 82% confidence after at least two probes, with a 45-point lead at
          70%, at entropy ≤ 0.45 bits after at least three — and never before the leading belief
          (or, for a slip, every belief still carrying weight) has faced a question that could have
          shown it. Never more than five probes.
        </p>

        <h2>3 · The prerequisite graph</h2>
        <p>
          Ten skills, each with declared prerequisites: equivalence underlies addition,
          comparison and multiplication; fraction multiplication underlies percentages;
          conversion underlies rates. Hypotheses are drawn from the whole chain, and a verdict
          whose leading belief belongs to a prerequisite is reported as a root cause, with the
          road drawn from the original topic back to it. This is the part a normal quiz cannot do:
          the mistake and its cause do not have to live in the same topic.
        </p>

        <h2>4 · Generated items, diagnostic distractors</h2>
        <p>
          Nothing is stored as a question bank. Each template draws numbers from a seeded
          generator and computes the correct answer and the tempting wrong ones from the same
          parameters. A wrong option is not noise; it is the arithmetic of a particular belief —
          adding across, distributing only the first term, adding the discount back. That makes
          practice items diagnostic as well: a returned signature is evidence, not just a miss.
        </p>

        <h2>5 · Mastery and retention</h2>
        <p>
          Each skill keeps an ability estimate in logit space, updated like a small Elo rating
          against item difficulty, and a stability that grows on success and halves on failure.
          Retention today is <code>0.5^(days / stability)</code>; the plan orders work by decayed
          mastery, urgency of the review, and how many other skills a weak prerequisite is
          blocking.
        </p>

        <h2>6 · Calibration</h2>
        <p>
          Every answer carries a confidence rating. The record is scored with the Brier score,
          the mean squared difference between stated probability and outcome, and drawn as a
          reliability curve. A student who is certain and wrong learns something the accuracy
          percentage cannot show.
        </p>

        <h2>What it does not do</h2>
        <ul>
          <li>It does not grade free text. The scanner recognises a handful of error shapes and says when it cannot; the diagnosis then starts blind.</li>
          <li>It does not call a language model. Every judgement is arithmetic over a small, inspectable model — so it runs offline, costs nothing, and gives the same answer twice.</li>
          <li>It does not pretend to cover a curriculum. Ten skills and eighteen beliefs are a proof of a method, and the data is plain JavaScript that a teacher could extend.</li>
          <li>It is not a replacement for a teacher. It is the twenty minutes after the red mark, when the useful question is “what did I believe?”</li>
        </ul>

        <h2>How it was built</h2>
        <p>
          Static HTML, CSS and ES modules; no framework, no build step, no dependencies. The
          engine is pure functions with 26 tests covering data integrity, likelihood
          normalisation, information gain, simulated students for every planted misconception,
          mastery decay, plan ordering, the scanner, the import graph, the offline cache, the
          manifest, a no-network check, accessibility and contrast, the report — and the same
          benchmark the <a href="#/lab">Bench</a> page runs. Screens and logic are separate so the
          agent can be tested without a browser. The whole payload is 242 KB uncompressed — 79 KB
          over the wire — with no dependencies.
        </p>
        <p>
          <a class="link-quiet" href="#/lab">Benchmark</a> ·
          <a class="link-quiet" href="docs/METHOD.md">Technical notes</a> ·
          <a class="link-quiet" href="docs/ARCHITECTURE.md">Architecture</a> ·
          <a class="link-quiet" href="docs/THREAT-MODEL.md">Threat model</a> ·
          <a class="link-quiet" href="docs/AI-DISCLOSURE.md">AI disclosure</a> ·
          <a class="link-quiet" href="download/mender-source.zip">Source (zip)</a>
        </p>
      </div>
    </div>
  </div>`;
}

export function mount() {}
