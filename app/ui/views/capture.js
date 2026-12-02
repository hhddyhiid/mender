import { SKILLS, getDomain } from "../../engine/curriculum.js";
import { scanMistake } from "../../engine/mistake.js";
import { sampleById } from "../samples.js";
import { esc, $, toast } from "../dom.js";

const sampleFromHash = () => {
  const query = location.hash.split("?")[1] ?? "";
  const id = new URLSearchParams(query).get("sample");
  return id ? sampleById(id) : null;
};

export function render(ctx) {
  const sample = sampleFromHash();
  const preset = {
    question: sample?.question ?? "",
    answer: sample?.answer ?? "",
    correct: sample?.correct ?? "",
  };
  const selectedSkill = sample?.id === "dist" ? "eq.distribute" : sample?.id === "pct" ? "pct.reverse" : sample ? "frac.add" : "";
  const skillOptions = SKILLS.map(
    (s) =>
      `<option value="${s.id}" ${s.id === selectedSkill ? "selected" : ""}>${getDomain(s.domain).name} · ${s.name}</option>`,
  ).join("");

  return `
  <div class="page">
    <div class="wrap">
      <div class="page-head">
        <div>
          <div class="eyebrow">New diagnosis</div>
          <h1>What did you get wrong?</h1>
          <p>Three fields are enough. The agent will do the rest with questions, not guesses.</p>
        </div>
        <span class="chip">≤ 5 probes · ~2 minutes</span>
      </div>

      <div class="split" style="gap:32px">
        <form class="card" id="capture-form" novalidate>
          <div class="field">
            <label for="q">The question</label>
            <textarea class="input input--short" id="q" name="question" rows="2" placeholder="e.g. 1/2 + 1/3">${esc(preset.question)}</textarea>
          </div>
          <div class="field-pair">
            <div class="field">
              <label for="a">Your answer</label>
              <textarea class="input input--short" id="a" name="answer" rows="1" placeholder="e.g. 2/5">${esc(preset.answer)}</textarea>
            </div>
            <div class="field">
              <label for="c">The correct answer <span style="font-weight:400;color:var(--ink-3)">(optional)</span></label>
              <textarea class="input input--short" id="c" name="correct" rows="1" placeholder="e.g. 5/6">${esc(preset.correct)}</textarea>
            </div>
          </div>

          <div class="field">
            <label for="skill">Topic</label>
            <select class="input" id="skill" name="skill">
              <option value="">Choose a topic…</option>
              ${skillOptions}
            </select>
            <p class="hint">Filled in automatically when the scanner recognises the error.</p>
          </div>

          <div class="scan" id="scan" aria-live="polite">
            <span class="icon">?</span>
            <span>Paste the question and your answer; the scanner will try to name the error shape.</span>
          </div>

          <div style="display:flex;justify-content:space-between;align-items:center;gap:16px;margin-top:22px;flex-wrap:wrap">
            <a class="link-quiet" href="#/">Cancel</a>
            <button class="btn btn--accent" type="submit">Begin diagnosis <span class="arrow">→</span></button>
          </div>
        </form>

        <aside>
          <div class="card card--flat" style="background:transparent">
            <h3 style="font-size:1rem;font-family:var(--sans);font-weight:700">What happens next</h3>
            <ol style="padding-left:18px;color:var(--ink-2);font-size:.92rem;line-height:1.6">
              <li>The agent proposes several explanations for the mistake, including a plain slip.</li>
              <li>It asks up to five questions, each chosen to divide those explanations.</li>
              <li>You rate how sure you are, which feeds the calibration record.</li>
              <li>It names the most likely belief and writes a repair against it.</li>
            </ol>
            <div class="scan" style="margin-top:18px;background:var(--paper-2);border-style:solid">
              <span class="icon">i</span>
              <span>Nothing is uploaded. The diagnosis runs in this tab and is saved only in this browser.</span>
            </div>
          </div>

          <div style="margin-top:18px">
            <div class="meta" style="font-family:var(--mono);font-size:.64rem;letter-spacing:.12em;text-transform:uppercase;color:var(--ink-3);margin-bottom:10px">Or try a sample</div>
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <a class="chip" href="#/capture?sample=frac">1/2 + 1/3 = 2/5</a>
              <a class="chip" href="#/capture?sample=dist">2(x + 3) = 2x + 3</a>
              <a class="chip" href="#/capture?sample=pct">25% off → $100</a>
            </div>
          </div>
        </aside>
      </div>
    </div>
  </div>`;
}

export function mount(ctx) {
  const form = $("#capture-form");
  if (!form) return;
  const q = $("#q");
  const a = $("#a");
  const c = $("#c");
  const skill = $("#skill");
  const scan = $("#scan");
  let hit = null;

  const runScan = () => {
    hit = scanMistake({ question: q.value, answer: a.value, correct: c.value });
    if (hit) {
      const s = SKILLS.find((x) => x.id === hit.skillId);
      if (s) skill.value = s.id;
      scan.className = "scan is-hit";
      scan.innerHTML = `<span class="icon">✓</span><span><b>${hit.label}</b> — ${hit.detail ?? ""}<br /><span style="opacity:.75">Starting hypothesis: ${hit.hint ? hit.label.toLowerCase() : "open"} — the agent will still test it.</span></span>`;
    } else {
      scan.className = "scan";
      const empty = !q.value.trim() || !a.value.trim();
      scan.innerHTML = `<span class="icon">?</span><span>${
        empty
          ? "Paste the question and your answer; the scanner will try to name the error shape."
          : "No known error shape matched. The agent will start blind and probe instead — that is a supported path, not a failure."
      }</span>`;
    }
  };

  [q, a, c].forEach((node) => node.addEventListener("input", runScan));
  runScan();

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!q.value.trim() || !a.value.trim()) {
      toast("Add the question and your answer first.");
      return;
    }
    if (!hit && !skill.value) {
      toast("Pick the topic so the agent knows which beliefs to test.");
      skill.focus();
      return;
    }
    ctx.pending = {
      question: q.value.trim(),
      answer: a.value.trim(),
      correct: c.value.trim(),
      scan: hit,
      skillId: hit?.skillId ?? skill.value,
      hint: hit?.hint ?? null,
    };
    ctx.diag = null;
    ctx.navigate("#/diagnose");
  });
}
