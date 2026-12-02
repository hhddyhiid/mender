import { SKILLS, MISCONCEPTIONS, getDomain, getSkill } from "../../engine/curriculum.js";
import { masteryOf } from "../../engine/mastery.js";
import { calibration, exportState, importState, blankState, streakDays } from "../../engine/state.js";
import { skillMap } from "../../engine/schedule.js";
import { calibrationChart, activityCells } from "../charts.js";
import { esc, pct, toast, dayLabel } from "../dom.js";

export function render(ctx) {
  const state = ctx.state;
  const now = Date.now();
  const cal = calibration(state);
  const rows = skillMap(state, now);
  const answered = state.answers.length;
  const correct = state.answers.filter((a) => a.correct).length;
  const accuracy = answered ? correct / answered : 0;
  const seenSkills = rows.filter((r) => r.seen).length;

  const skillRows = rows
    .map((r) => {
      const domain = getDomain(r.domain);
      const current = r.current ?? 0;
      const raw = r.mastery ?? 0;
      return `<div class="skill-row ${r.seen ? "" : "is-unseen"}">
        <div class="name"><small style="color:${domain.color}">${esc(domain.name)}</small>${esc(r.name)}</div>
        <div class="track" role="img" aria-label="${esc(r.name)}: ${Math.round(current * 100)}% retained">
          <div class="now" style="width:${Math.round(current * 100)}%"></div>
          ${r.seen ? `<div class="best" style="left:${Math.round(raw * 100)}%"></div>` : ""}
        </div>
        <div class="val">${r.seen ? pct(current) : "—"}</div>
      </div>`;
    })
    .join("");

  const atlas = MISCONCEPTIONS.map((m) => {
    const rec = state.misconceptions[m.id];
    const found = Boolean(rec && (rec.hits > 0 || rec.confirmed));
    return `<div class="atlas-item ${found ? "" : "is-locked"}">
      <div class="nm"><span>${esc(m.name)}</span>${found ? `<span class="hits">${rec.hits}×</span>` : ""}</div>
      <div class="st">${found ? `${esc(getSkill(m.skill).name)}${rec.confirmed ? " · confirmed" : ""}` : `${esc(getSkill(m.skill).name)} · not yet observed`}</div>
    </div>`;
  }).join("");

  const recent = state.sessions
    .slice(-5)
    .reverse()
    .map((s) => {
      const m = s.misconceptionId ? MISCONCEPTIONS.find((x) => x.id === s.misconceptionId) : null;
      return `<li style="display:flex;justify-content:space-between;gap:12px;padding:8px 0;border-bottom:1px solid rgba(201,189,167,.4)">
        <span>${esc(m ? m.name : "No stable cause")} <span style="color:var(--ink-3)">· ${esc(getSkill(s.skillId).name)}</span></span>
        <span style="font-family:var(--mono);font-size:.7rem;color:var(--ink-3)">${dayLabel(s.t, now)}</span>
      </li>`;
    })
    .join("");

  return `<div class="page">
    <div class="wrap">
      <div class="page-head">
        <div>
          <div class="eyebrow">Record</div>
          <h1>Progress</h1>
          <p>Mastery is what you showed. Retention is what is left of it today — the darker bar, with the thin mark at your peak.</p>
        </div>
        <div style="display:flex;gap:10px">
          <button class="btn btn--ghost btn--sm" id="export">Export data</button>
          <button class="btn btn--ghost btn--sm" id="import">Import</button>
        </div>
      </div>

      <div class="stats">
        <div class="stat"><div class="label">Answers</div><div class="value">${answered}</div><div class="sub">${seenSkills} of ${SKILLS.length} topics touched</div></div>
        <div class="stat"><div class="label">Accuracy</div><div class="value">${answered ? Math.round(accuracy * 100) : 0}%</div><div class="sub">${correct} correct</div></div>
        <div class="stat"><div class="label">Calibration</div><div class="value">${cal.brier == null ? "—" : cal.brier.toFixed(2)}</div><div class="sub">Brier score, lower is better</div></div>
        <div class="stat"><div class="label">Streak</div><div class="value">${streakDays(state, now)}<span style="font-size:1rem;color:var(--ink-3)"> d</span></div><div class="sub">${state.sessions.length} ${state.sessions.length === 1 ? "diagnosis" : "diagnoses"} run</div></div>
      </div>

      <div class="progress-grid">
        <div class="card">
          <div class="card-head"><h3>Skill map</h3><span class="meta">prerequisite order</span></div>
          ${skillRows}
        </div>

        <div class="card">
          <div class="card-head"><h3>Calibration</h3><span class="meta">${cal.n} answer${cal.n === 1 ? "" : "s"}</span></div>
          ${cal.n ? calibrationChart(cal) : `<p style="font-size:.88rem;color:var(--ink-3)">Answer a few items with a confidence rating and this chart appears: stated certainty against actual accuracy.</p>`}
          <div class="cal-legend">
            <span><i style="background:#c9bda7"></i>perfect</span>
            <span><i style="background:#256b63"></i>you</span>
            <span><i style="background:#d9532b;height:8px;width:8px;border-radius:50%"></i>bucket</span>
          </div>
          ${cal.n ? `<p style="font-size:.8rem;color:var(--ink-3);margin-top:12px">${cal.brier > 0.2 ? "You are less accurate than you feel — slow down on the high-confidence items." : "Your confidence tracks your accuracy reasonably well."}</p>` : ""}
        </div>
      </div>

      <div class="card" style="margin-top:22px">
        <div class="card-head"><h3>Misconception atlas</h3><span class="meta">${Object.keys(state.misconceptions).length} of ${MISCONCEPTIONS.length} encountered</span></div>
        <div class="atlas">${atlas}</div>
      </div>

      <div class="split" style="margin-top:22px;gap:22px">
        <div class="card">
          <div class="card-head"><h3>Last fourteen days</h3><span class="meta">answers per day</span></div>
          <div class="activity" aria-hidden="true">${activityCells(state.answers, now)}</div>
          <div class="cal-legend"><span>quiet</span><span style="margin-left:auto">busy</span></div>
        </div>
        <div class="card">
          <div class="card-head"><h3>Recent diagnoses</h3></div>
          ${recent ? `<ul style="list-style:none;padding:0;margin:0">${recent}</ul>` : `<p style="font-size:.88rem;color:var(--ink-3)">None yet.</p>`}
        </div>
      </div>

      <p style="margin-top:26px;font-size:.8rem;color:var(--ink-3)">
        Your data lives in this browser only. <button class="link-quiet" id="reset" style="background:none;border:0;border-bottom:1px solid var(--line-strong);cursor:pointer;font:inherit;color:var(--ink-2)">Reset everything</button>
      </p>
      <input type="file" id="import-file" accept="application/json" class="sr-only" />
    </div>
  </div>`;
}

export function mount(ctx) {
  const exportBtn = document.getElementById("export");
  exportBtn?.addEventListener("click", () => {
    const blob = new Blob([exportState(ctx.state)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `mender-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast("Exported. The file holds your answers, not your identity.");
  });

  const importBtn = document.getElementById("import");
  const file = document.getElementById("import-file");
  importBtn?.addEventListener("click", () => file?.click());
  file?.addEventListener("change", async () => {
    const chosen = file.files?.[0];
    if (!chosen) return;
    try {
      const text = await chosen.text();
      ctx.setState(() => importState(text));
      toast("Imported.");
    } catch (error) {
      toast(error.message ?? "That file could not be read.");
    }
    file.value = "";
  });

  document.getElementById("reset")?.addEventListener("click", () => {
    if (!window.confirm("Erase every answer, diagnosis and setting in this browser?")) return;
    ctx.setState(() => blankState());
    ctx.diag = null;
    ctx.pending = null;
    toast("Cleared.");
  });

  void masteryOf;
}
