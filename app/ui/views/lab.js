// The benchmark, in the page.
//
// A claim like "the agent finds the cause" is worth what it can be run against.
// This view runs the same simulation the test suite runs — every named
// misconception, several simulated students each — inside the browser tab and
// shows the result. No server, no chart hand-drawn from memory: the numbers on
// screen are computed when the page renders.

import { benchmark } from "../../engine/student.js";
import { MISCONCEPTIONS } from "../../engine/curriculum.js";
import { esc, pct } from "../dom.js";

const cache = new Map();

function resultsFor(seeds) {
  if (!cache.has(seeds)) cache.set(seeds, benchmark({ seeds }));
  return cache.get(seeds);
}

function rateClass(rate) {
  if (rate >= 0.999) return "is-full";
  if (rate >= 0.9) return "is-high";
  return "is-mid";
}

export function render(ctx) {
  const seeds = ctx.labSeeds ?? 8;
  const run = resultsFor(seeds);

  const rows = run.rows
    .slice()
    .sort((a, b) => a.rate - b.rate || a.meanProbes - b.meanProbes)
    .map((row) => {
      const misconception = MISCONCEPTIONS.find((m) => m.id === row.id);
      return `<tr>
        <td>
          <div class="bench-name">${esc(row.name)}</div>
          <div class="bench-sub">${esc(misconception?.statement ?? "")}</div>
        </td>
        <td class="bench-skill">${esc(row.skillName)}</td>
        <td>
          <div class="bench-rate">
            <div class="bar"><span class="${rateClass(row.rate)}" style="width:${Math.max(2, row.rate * 100)}%"></span></div>
            <b>${Math.round(row.rate * 100)}%</b>
          </div>
        </td>
        <td class="num">${row.meanProbes.toFixed(1)}</td>
        <td class="num"><a class="link-quiet" href="#/demo?skill=${encodeURIComponent(row.skill)}&belief=${encodeURIComponent(row.id)}">watch →</a></td>
      </tr>`;
    })
    .join("");

  return `<div class="page">
    <div class="wrap">
      <div class="page-head">
        <div>
          <div class="eyebrow">Evidence · runs in this tab</div>
          <h1>Does it actually find the cause?</h1>
          <p>Every one of the ${MISCONCEPTIONS.length} named beliefs, held by ${seeds} simulated students each. A student takes the option their belief would produce; when the belief does not apply, they answer like anyone else. The agent is not told which belief it is.</p>
        </div>
        <div class="bench-controls">
          <label class="bench-seeds">Students per belief
            <select id="bench-seeds" class="input input--inline">
              ${[4, 8, 20].map((n) => `<option value="${n}" ${n === seeds ? "selected" : ""}>${n}</option>`).join("")}
            </select>
          </label>
        </div>
      </div>

      <div class="stats">
        <div class="stat"><div class="label">Cause recovered</div><div class="value">${Math.round(run.rate * 100)}<span class="unit">%</span></div><div class="sub">${run.hits} of ${run.tests} diagnoses named the planted belief</div></div>
        <div class="stat"><div class="label">Probes per diagnosis</div><div class="value">${run.meanProbes.toFixed(1)}</div><div class="sub">mean, budget is five</div></div>
        <div class="stat"><div class="label">Beliefs at 100%</div><div class="value">${run.perfect}<span class="unit">/${run.rows.length}</span></div><div class="sub">recovered every time</div></div>
        <div class="stat"><div class="label">Where it is weakest</div><div class="value" style="font-size:1.05rem;line-height:1.3">${esc(run.worst?.name ?? "—")}</div><div class="sub">${Math.round((run.worst?.rate ?? 0) * 100)}% · ${run.worst ? esc(run.worst.skillName) : ""}</div></div>
      </div>

      <div class="card bench-card">
        <div class="card-head"><h3>Per belief</h3><span class="meta">sorted by recovery rate</span></div>
        <div class="bench-table-wrap">
          <table class="bench-table">
            <thead><tr><th>Belief</th><th>Topic</th><th>Recovered</th><th>Probes</th><th></th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      </div>

      <div class="split bench-notes">
        <div class="card card--flat" style="background:var(--paper-2)">
          <div class="card-head"><h3 style="font-size:.95rem;font-family:var(--sans);font-weight:700">What this number is</h3></div>
          <p style="font-size:.9rem;color:var(--ink-2);margin:0">
            The simulation is a model of a student, not a classroom study. What it does show is that the diagnosis is not
            pattern-matching on the prompt: the agent only sees which option was chosen, and a belief is only counted as
            recovered when the verdict names it. The same run is asserted in the test suite, so the page cannot quietly
            disagree with the tests.
          </p>
        </div>
        <div class="card card--flat" style="background:var(--paper-2)">
          <div class="card-head"><h3 style="font-size:.95rem;font-family:var(--sans);font-weight:700">What it does not show</h3></div>
          <p style="font-size:.9rem;color:var(--ink-2);margin:0">
            It does not measure whether a real student's mistake has one cause, how often they accept the repair, or whether
            the practice queue changes what they remember a month later. Those need real students, and this is a
            twenty-minute instrument, not a trial.
          </p>
        </div>
      </div>
    </div>
  </div>`;
}

export function mount(ctx) {
  const select = document.getElementById("bench-seeds");
  select?.addEventListener("change", () => {
    ctx.labSeeds = Number(select.value);
    ctx.rerender(false);
  });
}
