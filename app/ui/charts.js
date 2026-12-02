import { pct } from "./dom.js";

export function labelFor(hypothesis) {
  return hypothesis.id === "none" ? "One-off slip" : hypothesis.label;
}

export function beliefBars(hypotheses, posterior, limit = 5) {
  const rows = hypotheses
    .map((h, i) => ({ ...h, p: posterior[i] }))
    .sort((a, b) => b.p - a.p)
    .slice(0, limit);
  return rows
    .map((h, i) => {
      const lead = i === 0;
      return `<div class="belief ${lead ? "is-lead" : ""} ${h.id === "none" ? "is-none" : ""}">
        <div class="top"><span class="name" title="${h.label}">${labelFor(h)}</span><span class="pct">${pct(h.p)}</span></div>
        <div class="track"><div class="fill" style="width:${Math.max(1, h.p * 100)}%"></div></div>
      </div>`;
    })
    .join("");
}

/** Reliability diagram: stated confidence vs observed accuracy. */
export function calibrationChart(cal) {
  const W = 340;
  const H = 190;
  const pad = { l: 34, r: 12, t: 12, b: 30 };
  const x = (v) => pad.l + v * (W - pad.l - pad.r);
  const y = (v) => H - pad.b - v * (H - pad.t - pad.b);
  const gridlines = [0, 0.25, 0.5, 0.75, 1]
    .map(
      (v) =>
        `<line x1="${x(0)}" x2="${x(1)}" y1="${y(v)}" y2="${y(v)}" stroke="#ddd2bf" stroke-width="1" stroke-dasharray="${v === 0 || v === 1 ? "0" : "2 4"}"/>` +
        `<text x="${pad.l - 6}" y="${y(v) + 3}" text-anchor="end" font-size="8" fill="#6d7772" font-family="ui-monospace">${v * 100}</text>`,
    )
    .join("");
  const xTicks = [0, 50, 100]
    .map(
      (v) =>
        `<text x="${x(v / 100)}" y="${H - pad.b + 13}" text-anchor="middle" font-size="8" fill="#6d7772" font-family="ui-monospace">${v}%</text>`,
    )
    .join("");

  const points = cal.buckets.filter((b) => b.n > 0 && b.predicted != null);
  const line = points
    .map((b, i) => `${i === 0 ? "M" : "L"}${x(b.predicted).toFixed(1)},${y(b.actual).toFixed(1)}`)
    .join(" ");
  const dots = points
    .map(
      (b) =>
        `<circle cx="${x(b.predicted).toFixed(1)}" cy="${y(b.actual).toFixed(1)}" r="${3 + Math.min(4, Math.sqrt(b.n))}" fill="#d9532b" fill-opacity="0.82" stroke="#fcf8f1" stroke-width="1.5"><title>${Math.round(b.predicted * 100)}% stated, ${Math.round(b.actual * 100)}% correct (n=${b.n})</title></circle>`,
    )
    .join("");

  return `<svg class="cal-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Calibration: stated confidence against actual accuracy">
    ${gridlines}
    <line x1="${x(0)}" y1="${y(0)}" x2="${x(1)}" y2="${y(1)}" stroke="#c9bda7" stroke-width="1.2" stroke-dasharray="4 4"/>
    ${line ? `<path d="${line}" fill="none" stroke="#256b63" stroke-width="1.8" stroke-linejoin="round"/>` : ""}
    ${dots}
    ${xTicks}
    <text x="${x(0.5)}" y="${H - 2}" text-anchor="middle" font-size="8" fill="#6d7772" font-family="ui-monospace">HOW SURE YOU SAID YOU WERE</text>
  </svg>`;
}

export function activityCells(answers, now = Date.now(), days = 14) {
  const counts = new Map();
  for (const a of answers) {
    const key = new Date(a.t).toDateString();
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const cells = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(now - i * 86400000);
    const n = counts.get(d.toDateString()) ?? 0;
    const level = n === 0 ? 0 : n < 3 ? 1 : n < 6 ? 2 : n < 10 ? 3 : 4;
    cells.push(
      `<div class="cell" data-n="${level}" title="${d.toLocaleDateString(undefined, { month: "short", day: "numeric" })}: ${n} answer${n === 1 ? "" : "s"}"></div>`,
    );
  }
  return cells.join("");
}

export function chain(skillIds, rootSkillId, names) {
  return skillIds
    .map((id) => {
      const isRoot = id === rootSkillId;
      return `<li class="${isRoot ? "is-root" : ""}">${names[id] ?? id}${isRoot ? " — the belief lives here" : ""}</li>`;
    })
    .join("");
}
