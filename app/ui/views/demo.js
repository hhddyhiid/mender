// A diagnosis you can watch.
//
// Judges and first-time visitors should not have to invent a mistake to see what
// the agent does. This view runs a fixed, reproducible session against a
// simulated student and reveals it beat by beat — the same engine calls, the
// same belief bars, no canned screenshots. Nothing here is written to the
// student's own record.

import { simulateDiagnosis } from "../../engine/student.js";
import { getMisconception, getSkill, prereqChain } from "../../engine/curriculum.js";
import { beliefBars } from "../charts.js";
import { esc, pct, announce } from "../dom.js";

const DEMO = {
  skillId: "frac.add",
  beliefId: "m.equiv.one-part",
  seed: "demo:frac.add:m.equiv.one-part:0",
  pending: {
    question: "1/2 + 1/3",
    answer: "2/5",
    correct: "5/6",
  },
};

// The pace can be slowed for a recording or a reader who wants longer; anything
// outside 900–6000 ms is clamped so a stray parameter cannot freeze the demo.
const DEFAULT_STEP_MS = 1900;

const state = {
  stepMs: DEFAULT_STEP_MS,
  trace: null,
  session: null,
  step: 0,
  playing: false,
  timer: null,
  key: null,
};

function load(preset) {
  const params = new URLSearchParams((location.hash.split("?")[1] ?? ""));
  const beliefId = params.get("belief") || preset?.beliefId || DEMO.beliefId;
  const skillId = params.get("skill") || preset?.skillId || DEMO.skillId;
  const seed = params.get("seed") || preset?.seed || `demo:${skillId}:${beliefId}:0`;
  const pace = Number(params.get("ms"));
  state.stepMs = Number.isFinite(pace) && pace > 0 ? Math.min(6000, Math.max(900, pace)) : DEFAULT_STEP_MS;
  const key = `${skillId}|${beliefId}|${seed}`;
  if (state.key === key && state.trace) return;
  const run = simulateDiagnosis({ skillId, beliefId, seed });
  state.trace = run.trace;
  state.session = run.session;
  state.key = key;
  state.step = 0;
  state.playing = false;
}

const totalSteps = () => 1 + state.trace.length * 2 + 1;

function stop() {
  if (state.timer) clearInterval(state.timer);
  state.timer = null;
  state.playing = false;
}

function start(ctx) {
  stop();
  state.playing = true;
  state.timer = setInterval(() => {
    if (!location.hash.startsWith("#/demo")) {
      stop();
      return;
    }
    if (state.step >= totalSteps()) {
      stop();
      ctx.rerender(false);
      return;
    }
    state.step += 1;
    if (state.step >= totalSteps()) stop();
    ctx.rerender(false);
  }, state.stepMs);
}

function intro(session) {
  const skill = getSkill(session.skillId);
  return `<div class="msg"><div class="avatar" aria-hidden="true">M</div><div><div class="who">Mender</div><div class="body"><p>
    You brought me <b>${esc(DEMO.pending.question)}</b>, answered <b>${esc(DEMO.pending.answer)}</b> instead of <b>${esc(DEMO.pending.correct)}</b>.
    Before I explain, I want to know what produced it. Up to five short questions — answer as you would in class, and say how sure you are.
  </p><p class="dim">Topic: ${esc(skill.name)} · a simulated student is answering these, so this run is reproducible.</p></div></div></div>`;
}

function questionBlock(entry, index) {
  const item = entry.item;
  const chosen = item.choices[entry.choiceIndex];
  return `<div class="msg"><div class="avatar" aria-hidden="true">M</div><div><div class="who">Mender · probe ${index + 1}</div><div class="body"><p>${item.prompt}</p></div></div></div>
    <div class="msg msg--student"><div class="avatar" aria-hidden="true">Y</div><div><div class="who">Student · ${entry.correct ? "correct" : "confident"}</div><div class="body"><p>${chosen.html}${entry.correct ? "" : ` <span class="tag-note">chosen</span>`}</p></div></div></div>
    <div class="msg"><div class="avatar" aria-hidden="true">M</div><div><div class="who">Mender</div><div class="body"><p>${entry.line}</p></div></div></div>`;
}

function currentPosterior() {
  if (state.step === 0) return state.session.prior;
  const answered = Math.min(state.trace.length, Math.floor((state.step) / 2));
  if (!answered) return state.session.prior;
  return state.trace[answered - 1].posterior;
}

function verdictBlock() {
  const v = state.session.verdict;
  if (!v) return "";
  const m = v.misconception;
  const chain = prereqChain(state.session.skillId);
  return `<section class="verdict demo-verdict">
    <div class="verdict-card">
      <div class="verdict-kicker">Diagnosis · ${state.session.probes.length} probes · ${v.confidence} confidence</div>
      <h2>${esc(m ? m.name : "Most likely a slip, not a belief.")}</h2>
      <p class="verdict-sub">${
        m
          ? `The student is answering as if: “${esc(m.statement)}”`
          : "The answers were not consistent with any single misconception."
      }</p>
      <div class="prob-meter">
        <div class="bar"><span style="width:${Math.round(v.probability * 100)}%"></span></div>
        <span class="val">${pct(v.probability)} ${m ? "likely" : "no stable belief"} · entropy ${v.entropy.toFixed(2)} bits</span>
      </div>
      <div class="verdict-grid">
        <div>
          <h3>Where it sits</h3>
          <ul class="chain">
            ${chain
              .map(
                (s) =>
                  `<li class="${s.id === (v.rootCause?.skillId ?? m?.skill) ? "is-root" : ""}">${esc(s.name)}${
                    s.id === (v.rootCause?.skillId ?? m?.skill) ? " — the belief lives here" : ""
                  }</li>`,
              )
              .join("")}
          </ul>
          ${v.rootCause ? `<p class="verdict-note">The sum was the symptom. The belief sits one topic back, in ${esc(getSkill(m.skill).name.toLowerCase())}.</p>` : ""}
        </div>
        <div>
          <h3>The repair</h3>
          <div class="remedy">
            ${m ? `<p>${esc(m.why)}</p><p><b>${esc(m.remedy.idea)}</b></p><ol>${m.remedy.steps.map((s) => `<li>${esc(s)}</li>`).join("")}</ol>` : ""}
          </div>
        </div>
      </div>
      <div class="actions-row" style="margin-top:26px">
        <a class="link-quiet" href="#/lab">See the benchmark behind this →</a>
        <a class="btn btn--accent" href="#/capture">Try it on my own mistake <span class="arrow">→</span></a>
      </div>
    </div>
  </section>`;
}

export function render(ctx) {
  load(ctx.demoPreset);
  const trace = state.trace;
  const shown = Math.min(trace.length, Math.floor(state.step / 2));
  const atQuestion = state.step > 0 && state.step < trace.length * 2 && state.step % 2 === 1;
  const questionIndex = Math.floor((state.step - 1) / 2);
  const done = state.step >= totalSteps();
  const posterior = currentPosterior();
  const entropy = posterior.reduce((s, p) => (p > 0 ? s - p * Math.log2(p) : s), 0);
  const leader = state.session.hypotheses
    .map((h, i) => ({ ...h, p: posterior[i] }))
    .sort((a, b) => b.p - a.p)[0];
  const entry = atQuestion ? trace[questionIndex] : null;

  const messages = [intro(state.session)];
  for (let i = 0; i < shown; i += 1) messages.push(questionBlock(trace[i], i));

  const dots = trace
    .map((_, i) => `<span class="dot ${i < shown ? "is-done" : i === shown && !done ? "is-now" : ""}"></span>`)
    .join("");

  return `<div class="page demo-page">
    <div class="wrap">
      <div class="page-head">
        <div>
          <div class="eyebrow">Live demo · no typing</div>
          <h1>Watch it diagnose</h1>
          <p>A student brings one wrong answer. Two questions later the agent names a belief that sits in a different topic — and says why it asked each question.</p>
        </div>
        <div class="demo-controls">
          <button class="btn btn--ghost btn--sm" id="demo-restart">Restart</button>
          <button class="btn btn--sm" id="demo-toggle">${state.playing ? "Pause" : done ? "Replay" : "Play"}</button>        </div>
      </div>

      <div class="dx-shell demo-shell">
        <div>
          <div class="dx-head">
            <div>
              <div class="eyebrow" style="margin-bottom:8px">${esc(getSkill(state.session.skillId).name)} · diagnosing</div>
              <h2>${esc(getSkill(state.session.skillId).name)}</h2>
            </div>
            <div class="dx-progress" aria-label="Probe progress">${dots}</div>
          </div>
          <div class="transcript demo-transcript" aria-live="polite">${messages.join("")}</div>
          ${
            entry
              ? `<div class="question demo-question">
                  <div class="qmeta"><span>Next question</span><span>information gain ${entry.gain.toFixed(2)} bits</span></div>
                  <div class="stem">${entry.item.prompt}</div>
                  <div class="options" role="group" aria-label="Answer options">${entry.item.choices
                    .map((c, i) => `<div class="option"><span class="key" aria-hidden="true">${"ABCDE"[i] ?? i + 1}</span><span class="val">${c.html}</span></div>`)
                    .join("")}</div>
                </div>`
              : ""
          }
          ${done ? verdictBlock() : ""}
        </div>

        <aside class="mind">
          <div class="card">
            <div class="mind-head"><span class="live"></span>The agent’s mind</div>
            ${beliefBars(state.session.hypotheses, posterior, 4)}
            <div class="entropy"><span>Uncertainty</span><b>${entropy.toFixed(2)} bits</b></div>
            <p class="sr-only" role="status">Leading explanation: ${leader.id === "none" ? "a one-off slip" : leader.label}, ${pct(leader.p)}.</p>
            ${
              entry
                ? `<p class="why"><b>Why this question:</b> ${esc(entry.reason)}${
                    entry.target ? ` <span class="dim">The most probable cause not yet tested is “${esc(getMisconception(entry.target)?.name.toLowerCase() ?? "")}”.</span>` : ""
                  }</p>`
                : `<p class="why">${done ? "The leading belief is stable across the probes; further questions would mostly repeat what is already known." : "Each bar is a probability over causes. Watch them move as the student answers."}</p>`
            }
          </div>
          <p class="demo-foot">The student here is simulated from a named misconception, which is why the run is reproducible. Nothing on this page is saved to your record.</p>
        </aside>
      </div>
    </div>
  </div>`;
}

export function mount(ctx) {
  load(ctx.demoPreset);
  const toggle = document.getElementById("demo-toggle");
  const restart = document.getElementById("demo-restart");
  restart?.addEventListener("click", () => {
    stop();
    state.step = 0;
    start(ctx);
  });
  toggle?.addEventListener("click", () => {
    if (state.playing) {
      stop();
      ctx.rerender(false);
      return;
    }
    if (state.step >= totalSteps()) state.step = 0;
    start(ctx);
    ctx.rerender(false);
  });
  if (!state.playing && state.step === 0 && !state.timer) {
    // Start on arrival, once.
    setTimeout(() => {
      if (location.hash.startsWith("#/demo") && state.step === 0) {
        start(ctx);
        ctx.rerender(false);
      }
    }, 350);
  }
  // The conversation grows downward; keep the newest exchange in view. The
  // panel scrolls internally so the next question is never pushed off screen.
  const transcript = document.querySelector(".demo-transcript");
  if (transcript) transcript.scrollTop = transcript.scrollHeight;
  if (state.step >= totalSteps()) {
    announce("Diagnosis complete.");
    const verdict = document.querySelector(".demo-verdict");
    if (verdict) {
      // Leave room for the sticky header so the verdict's title is not clipped.
      const y = verdict.getBoundingClientRect().top + window.scrollY - 118;
      window.scrollTo({ top: Math.max(0, y), behavior: "smooth" });
    }
  }
}

export function teardown() {
  stop();
}

export { totalSteps };
