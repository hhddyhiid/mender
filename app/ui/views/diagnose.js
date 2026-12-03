import { getSkill, getDomain, getMisconception, prereqChain } from "../../engine/curriculum.js";
import { buildVerdict, createSession, nextProbe, answerProbe, probeReason, MAX_PROBES } from "../../engine/diagnose.js";
import { buildItem } from "../../engine/templates.js";
import { recordAnswer, recordSession } from "../../engine/state.js";
import { buildReport, reportFilename, downloadText } from "../../engine/report.js";
import { beliefBars } from "../charts.js";
import { esc, $, pct, announce, toast } from "../dom.js";

const LETTERS = ["A", "B", "C", "D", "E"];

function startSession(ctx, pending) {
  const skillId = pending?.skillId ?? "frac.add";
  const session = createSession({
    skillId,
    hint: pending?.hint ?? null,
    seed: `${skillId}:${Date.now()}`,
  });
  const diag = {
    key: `${skillId}|${pending?.question ?? ""}|${pending?.answer ?? ""}`,
    session,
    probe: null,
    why: "",
    selected: null,
    confidence: 60,
    submitted: null,
    showVerdict: false,
    recorded: false,
    pending,
  };
  diag.probe = nextProbe(session);
  diag.why = diag.probe?.item ? probeReason(session, diag.probe) : "";
  ctx.diag = diag;
  return diag;
}

function introLine(pending) {
  if (!pending) {
    return "Show me a mistake you made and I will find out what produced it. I will ask up to five short questions, and I would like you to answer the way you would in class.";
  }
  const q = esc(pending.question);
  const a = esc(pending.answer);
  return `You brought me <b>${q}</b>, answered <b>${a}</b>${
    pending.correct ? ` instead of <b>${esc(pending.correct)}</b>` : ""
  }. Before I explain, I want to know what produced it — up to five short questions. Answer as you would in class, and say how sure you are.`;
}

function transcript(diag) {
  // While a question is on the table, its own card carries it; the transcript
  // holds only the exchanges that are finished.
  const probes =
    diag.submitted && !diag.showVerdict ? diag.session.probes.slice(0, -1) : diag.session.probes;
  const blocks = [
    `<div class="msg"><div class="avatar" aria-hidden="true">M</div><div><div class="who">Mender</div><div class="body"><p>${introLine(diag.pending)}</p></div></div></div>`,
  ];
  for (const probe of probes) {
    const chosen = probe.item.choices[probe.choiceIndex];
    blocks.push(
      `<div class="msg"><div class="avatar" aria-hidden="true">M</div><div><div class="who">Mender · probe</div><div class="body"><p>${probe.item.prompt}</p></div></div></div>`,
      `<div class="msg msg--student"><div class="avatar" aria-hidden="true">Y</div><div><div class="who">You · ${probe.confidence}% sure</div><div class="body"><p>${chosen.html}</p></div></div></div>`,
    );
    if (probe.line) {
      blocks.push(
        `<div class="msg"><div class="avatar" aria-hidden="true">M</div><div><div class="who">Mender</div><div class="body"><p>${probe.line}</p></div></div></div>`,
      );
    }
  }
  return blocks.join("");
}

function questionCard(diag) {
  const { probe, session } = diag;
  if (!probe?.item) return "";
  const item = probe.item;
  const submitted = diag.submitted;
  const options = item.choices
    .map((choice, index) => {
      const classes = ["option"];
      let pressed = diag.selected === index ? "true" : "false";
      if (submitted) {
        if (index === item.correctIndex) classes.push("is-correct");
        else if (index === diag.selected) classes.push("is-wrong");
        pressed = "false";
      } else if (diag.selected === index) {
        pressed = "true";
      }
      return `<button type="button" class="${classes.join(" ")}" data-choice="${index}" aria-pressed="${pressed}" ${
        submitted ? "disabled" : ""
      }><span class="key" aria-hidden="true">${LETTERS[index] ?? index + 1}</span><span class="val">${choice.html}</span></button>`;
    })
    .join("");

  const feedback = submitted
    ? `<div class="feedback ${submitted.correct ? "is-correct" : "is-wrong"}">
        <span class="label">${submitted.correct ? "Correct" : "Not quite"}</span>
        <div>${submitted.line}</div>
        <details><summary>Where that comes from</summary><div class="solution">${item.solution}</div></details>
      </div>`
    : "";

  return `<div class="question">
    <div class="qmeta">
      <span>Probe ${session.probes.length + (submitted ? 0 : 1)} of ${MAX_PROBES}</span>
      <span>${esc(getSkill(item.skill).name)}${diag.probe?.gain != null ? ` · IG ${diag.probe.gain.toFixed(2)}` : ""}</span>
    </div>
    <div class="stem">${item.prompt}</div>
    <div class="options" role="group" aria-label="Answer options">${options}</div>
    ${
      submitted
        ? feedback
        : `<div class="confidence">
            <div class="row"><span>How sure are you?</span><output id="conf-out">${diag.confidence}%</output></div>
            <input type="range" id="conf" min="0" max="100" step="5" value="${diag.confidence}" aria-label="Confidence in your answer" />
            <div class="range-labels"><span>GUESSING</span><span>FAIRLY SURE</span><span>CERTAIN</span></div>
          </div>`
    }
    <div class="actions-row">
      ${
        submitted
          ? `<button class="btn" id="continue">${session.finished ? "See the diagnosis" : "Continue"} <span class="arrow">→</span></button>`
          : `<button class="btn" id="submit" disabled>Lock in answer</button>`
      }
    </div>
  </div>`;
}

function whyDetails(diag) {
  const probe = diag.probe;
  if (!probe?.alternatives?.length) return "";
  const rows = probe.alternatives
    .map(
      (alt) =>
        `<tr><td>${esc(alt.prompt)}</td><td class="num">${alt.gain.toFixed(2)}</td><td class="num">${alt.score.toFixed(2)}</td></tr>`,
    )
    .join("");
  return `<details class="why-details">
    <summary>How this question was chosen</summary>
    <table class="why-table">
      <thead><tr><th>Candidate question</th><th>Gain (bits)</th><th>Score</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <p>${probe.considered} questions were available across the topic and its prerequisites. Each was scored by how much
    uncertainty its answer would remove (expected information gain).${probe.target ? ` While “no stable belief” was leading, the
    agent first tested the most probable cause it had not tested yet: <b>${esc(getMisconception(probe.target)?.name ?? probe.target)}</b>.` : ""}</p>
  </details>`;
}

function verdictPanel(diag, ctx) {
  const v = diag.session.verdict;
  const skill = getSkill(diag.session.skillId);
  const chain = prereqChain(diag.session.skillId);
  const rootId = v?.rootCause?.skillId ?? (v?.misconception?.skill ?? diag.session.skillId);
  const names = Object.fromEntries(chain.map((s) => [s.id, s.name]));
  const m = v?.misconception;

  const title = v?.isSlip ? "Most likely a slip, not a belief." : m ? m.name : "No stable cause found.";
  const sub = v?.isSlip
    ? "Your answers were inconsistent with any single misconception. That is good news — it usually means a careless moment rather than a broken rule."
    : m
      ? `You are answering as if: “${esc(m.statement)}” This is what it looks like on paper: ${esc(m.signal)}`
      : "The probes did not converge. A verification set is the honest next step.";

  const alt = v?.alternatives?.filter((a) => a.id !== "none" && a.probability >= 0.02).slice(0, 2) ?? [];

  return `<section class="verdict">
    <div class="verdict-card">
      <div class="verdict-kicker">Diagnosis · ${diag.session.probes.length} probe${diag.session.probes.length === 1 ? "" : "s"} · ${v?.confidence ?? "low"} confidence</div>
      <h1 class="verdict-title">${esc(title)}</h1>
      <p class="verdict-sub">${sub}</p>
      <div class="prob-meter">
        <div class="bar"><span style="width:${Math.round((v?.probability ?? 0) * 100)}%"></span></div>
        <span class="val">${pct(v?.probability ?? 0)} ${v?.isSlip ? "no stable belief" : "likely"} · entropy ${(v?.entropy ?? 0).toFixed(2)} bits</span>
      </div>

      <div class="verdict-grid">
        <div>
          <h3>${v?.isSlip ? "What was checked" : "Where it sits"}</h3>
          ${
            v?.isSlip
              ? `<ul class="chain"><li class="is-root">${esc(skill.name)} and its prerequisites were ruled out as a fixed cause.</li></ul>`
              : `<ul class="chain">
                  ${chain
                    .map(
                      (s) =>
                        `<li class="${s.id === rootId ? "is-root" : ""}">${esc(names[s.id])}${
                          s.id === rootId ? " — the belief lives here" : ""
                        }</li>`,
                    )
                    .join("")}
                </ul>`
          }
          <h3>Evidence</h3>
          <ul class="evidence-list">
            ${v?.evidence
              .map(
                (e) =>
                  `<li><span class="mark ${e.correct ? "ok" : "no"}">${e.correct ? "✓" : "×"}</span><span class="q" title="${esc(e.question)}">${esc(e.question)}</span><span class="pct">${e.confidence}%</span></li>`,
              )
              .join("")}
          </ul>
          ${
            alt.length
              ? `<p style="margin-top:14px;font-size:.82rem;color:var(--ink-3)">Also considered: ${alt
                  .map((a) => `${esc(a.label)} (${pct(a.probability)})`)
                  .join(" · ")}</p>`
              : ""
          }
        </div>
        <div>
          <h3>${m ? "The repair" : "What to do with a slip"}</h3>
          <div class="remedy">
            ${
              m
                ? `<p>${esc(m.why)}</p>
                   <p><b>${esc(m.remedy.idea)}</b></p>
                   <ol>${m.remedy.steps.map((s) => `<li>${esc(s)}</li>`).join("")}</ol>`
                : `<p>A slip is repaired by verification, not explanation: two or three fresh items on ${esc(skill.name.toLowerCase())}, answered slowly, with a check written next to each.</p>
                   <p><b>If the same error signature returns</b>, Mender will treat it as a belief and build the full repair.</p>`
            }
          </div>
        </div>
      </div>

      <div class="actions-row" style="margin-top:28px">
        <a class="link-quiet" href="#/capture">Diagnose another</a>
        <div class="actions-group">
          <button class="btn btn--ghost btn--sm" id="save-report">Save report</button>
          <button class="btn btn--ghost btn--sm" id="print-report">Print</button>
          <button class="btn btn--accent" id="to-plan">Build my plan <span class="arrow">→</span></button>
        </div>
      </div>
    </div>
  </section>`;
}

export function render(ctx) {
  if (!ctx.diag) startSession(ctx, ctx.pending);
  const diag = ctx.diag;
  if (diag.showVerdict && diag.session.verdict) {
    return `<div class="wrap">${verdictPanel(diag, ctx)}</div>`;
  }
  const skill = getSkill(diag.session.skillId);
  const domain = getDomain(skill.domain);
  const probe = diag.probe;
  const done = diag.session.probes.length;

  const dots = Array.from({ length: MAX_PROBES }, (_, i) => {
    const cls = i < done ? "is-done" : i === done && !diag.session.finished ? "is-now" : "";
    return `<span class="dot ${cls}"></span>`;
  }).join("");

  const mind = diag.session.finished
    ? `<div class="mind"><div class="card">
        <div class="mind-head"><span class="live"></span>Final belief state</div>
        ${beliefBars(diag.session.hypotheses, diag.session.posterior)}
        <div class="entropy"><span>Uncertainty</span><b>${diag.session.verdict.entropy.toFixed(2)} bits</b></div>
        <p class="why">${diag.session.verdict.isSlip ? "No single belief explains the answers; a verification set is the honest next step." : "The leading belief is stable across the probes; further questions would mostly repeat what is already known."}</p>
      </div></div>`
    : `<div class="mind"><div class="card">
        <div class="mind-head"><span class="live"></span>The agent’s mind</div>
        ${beliefBars(diag.session.hypotheses, diag.session.posterior)}
        <div class="entropy"><span>Uncertainty</span><b>${(diag.session.verdict?.entropy ?? entropyOf(diag)).toFixed(2)} bits</b></div>
        ${probe?.item ? `<p class="why"><b>Why this question:</b> ${esc(diag.why)}</p>${whyDetails(diag)}` : ""}
      </div></div>`;

  return `<div class="wrap">
    <div class="dx-shell">
      <div>
        <div class="dx-head">
          <div>
            <div class="eyebrow" style="margin-bottom:8px">${esc(domain.name)} · diagnosing</div>
            <h1>${esc(skill.name)}</h1>
          </div>
          <div class="dx-progress" aria-label="Probe progress">${dots}</div>
        </div>
        <div class="transcript">${transcript(diag)}</div>
        ${questionCard(diag)}
      </div>
      ${mind}
    </div>
  </div>`;
}

function entropyOf(diag) {
  return diag.session.posterior.reduce((s, p) => (p > 0 ? s - p * Math.log2(p) : s), 0);
}

export function mount(ctx) {
  const diag = ctx.diag;
  if (!diag) return;

  const choices = document.querySelectorAll("[data-choice]");
  choices.forEach((btn) => {
    btn.addEventListener("click", () => {
      if (diag.submitted) return;
      diag.selected = Number(btn.dataset.choice);
      choices.forEach((b) => b.setAttribute("aria-pressed", "false"));
      btn.setAttribute("aria-pressed", "true");
      const submit = $("#submit");
      if (submit) submit.disabled = false;
    });
  });

  const conf = $("#conf");
  if (conf) {
    conf.addEventListener("input", () => {
      diag.confidence = Number(conf.value);
      const out = $("#conf-out");
      if (out) out.textContent = `${diag.confidence}%`;
    });
  }

  const submit = $("#submit");
  if (submit) {
    submit.addEventListener("click", () => {
      if (diag.selected == null) return;
      const item = diag.probe.item;
      const choiceIndex = diag.selected;
      const result = answerProbe(diag.session, { item }, choiceIndex, diag.confidence);
      const probe = diag.session.probes[diag.session.probes.length - 1];
      probe.line = result.line;
      diag.submitted = {
        correct: choiceIndex === item.correctIndex,
        line: result.line,
      };
      ctx.setState((state) =>
        recordAnswer(state, {
          skillId: item.skill,
          item,
          choiceIndex,
          confidence: diag.confidence,
          source: "diagnosis",
        }),
      );
      if (result.finished && !diag.recorded) {
        ctx.setState((state) =>
          recordSession(state, {
            skillId: diag.session.skillId,
            verdict: diag.session.verdict,
            probes: diag.session.probes,
          }),
        );
        diag.recorded = true;
      }
      announce(result.line);
      ctx.rerender(false);
      requestAnimationFrame(() => {
        const next = document.getElementById("continue");
        if (next) {
          const box = next.getBoundingClientRect();
          if (box.bottom > window.innerHeight - 16) {
            next.scrollIntoView({ block: "center", behavior: "smooth" });
          }
        }
      });
    });
  }

  const cont = $("#continue");
  if (cont) {
    cont.addEventListener("click", () => {
      if (diag.session.finished) {
        diag.showVerdict = true;
        ctx.rerender(false);
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      const next = nextProbe(diag.session);
      if (!next) {
        diag.session.finished = true;
        diag.session.verdict = buildVerdict(diag.session);
        diag.showVerdict = true;
        if (!diag.recorded) {
          ctx.setState((state) =>
            recordSession(state, {
              skillId: diag.session.skillId,
              verdict: diag.session.verdict,
              probes: diag.session.probes,
            }),
          );
          diag.recorded = true;
        }
        ctx.rerender(false);
        return;
      }
      diag.probe = next;
      diag.why = next?.item ? probeReason(diag.session, next) : "";
      diag.selected = null;
      diag.confidence = 60;
      diag.submitted = null;
      ctx.rerender(false);
      requestAnimationFrame(() => {
        document.querySelector(".question")?.scrollIntoView({ block: "start", behavior: "smooth" });
      });
    });
  }

  const toPlan = $("#to-plan");
  if (toPlan) {
    toPlan.addEventListener("click", () => {
      ctx.diag = null;
      ctx.pending = null;
      ctx.navigate("#/plan");
    });
  }

  const saveReport = $("#save-report");
  if (saveReport) {
    saveReport.addEventListener("click", () => {
      const at = Date.now();
      const text = buildReport({
        verdict: diag.session.verdict,
        session: diag.session,
        pending: diag.pending,
        state: ctx.state,
        at,
      });
      downloadText(reportFilename(at), text);
      toast("Report saved. It holds the diagnosis, not your name.");
    });
  }

  const printReport = $("#print-report");
  if (printReport) {
    printReport.addEventListener("click", () => window.print());
  }

  void buildItem;
}
