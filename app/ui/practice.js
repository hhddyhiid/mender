import { getDomain, getSkill } from "../engine/curriculum.js";
import { buildItem, templatesForSkill } from "../engine/templates.js";
import { recordAnswer } from "../engine/state.js";
import { masteryOf } from "../engine/mastery.js";
import { pct, toast } from "./dom.js";

const LETTERS = ["A", "B", "C", "D", "E"];
const CONF = [
  { v: 30, label: "Guessing" },
  { v: 65, label: "Fairly sure" },
  { v: 90, label: "Certain" },
];

function makeItems(skillId, count) {
  const templates = templatesForSkill(skillId);
  if (!templates.length) return [];
  const items = [];
  for (let i = 0; i < count; i += 1) {
    const tpl = templates[i % templates.length];
    let item = null;
    for (let attempt = 0; attempt < 6 && !item; attempt += 1) {
      try {
        item = buildItem(tpl.id, `${skillId}:${Date.now()}:${i}:${attempt}`);
      } catch {
        item = null;
      }
    }
    if (item) items.push(item);
  }
  return items;
}

export function openPractice(ctx, { skillId, count = 2 }) {
  const skill = getSkill(skillId);
  const items = makeItems(skillId, count);
  if (!items.length) {
    toast("No items available for this topic yet.");
    return;
  }
  const session = {
    skillId,
    items,
    index: 0,
    selected: null,
    confidence: 65,
    answered: null,
    results: [],
    before: ctx.state.skills[skillId] ? masteryOf(ctx.state.skills[skillId]) : 0,
  };
  ctx.practice = session;
  draw(ctx);

  const onKey = (event) => {
    if (event.key === "Escape") close(ctx);
  };
  document.addEventListener("keydown", onKey, { once: true });
  ctx._practiceKey = onKey;
}

function close(ctx) {
  closeSheet(ctx);
}

export function closeSheet(ctx, { silent = false } = {}) {
  ctx.practice = null;
  const root = document.getElementById("sheet-root");
  if (root) root.innerHTML = "";
  if (!silent) ctx.rerender(false);
}

function questionHTML(s) {
  const item = s.items[s.index];
  const answered = s.answered;
  return `<div class="question" style="box-shadow:none;border:0;padding:0;background:transparent;animation:none">
    <div class="qmeta"><span>${getSkill(s.skillId).name}</span><span>${s.index + 1} / ${s.items.length}</span></div>
    <div class="stem">${item.prompt}</div>
    <div class="options" role="group" aria-label="Answer options">
      ${item.choices
        .map((c, i) => {
          const cls = ["option"];
          if (answered) {
            if (i === item.correctIndex) cls.push("is-correct");
            else if (i === s.selected) cls.push("is-wrong");
          }
          const pressed = !answered && s.selected === i ? "true" : "false";
          return `<button type="button" class="${cls.join(" ")}" data-choice="${i}" aria-pressed="${pressed}" ${answered ? "disabled" : ""}>
            <span class="key" aria-hidden="true">${LETTERS[i]}</span><span class="val">${c.html}</span></button>`;
        })
        .join("")}
    </div>
    ${
      answered
        ? `<div class="feedback ${answered.correct ? "is-correct" : "is-wrong"}">
             <span class="label">${answered.correct ? "Correct" : "Not quite"}</span>
             <div>${answered.correct ? "That is the move." : "Look at why the other option is tempting:"}</div>
             <details open><summary>Solution</summary><div class="solution">${item.solution}</div></details>
           </div>`
        : `<div class="confidence">
             <div class="row"><span>How sure are you?</span><output id="conf-out">${s.confidence}%</output></div>
             <div style="display:flex;gap:8px;flex-wrap:wrap" role="group" aria-label="Confidence">
               ${CONF.map(
                 (c) =>
                   `<button type="button" class="chip ${s.confidence === c.v ? "chip--accent" : ""}" data-conf="${c.v}">${c.label}</button>`,
               ).join("")}
             </div>
           </div>`
    }
    <div class="actions-row">
      ${
        answered
          ? `<button class="btn" id="next-item">${s.index + 1 < s.items.length ? "Next" : "Finish"} <span class="arrow">→</span></button>`
          : `<button class="btn" id="submit-item" ${s.selected == null ? "disabled" : ""}>Check</button>`
      }
    </div>
  </div>`;
}

function summaryHTML(s, after) {
  const right = s.results.filter((r) => r).length;
  const delta = (after - s.before) * 100;
  return `<div style="text-align:center;padding:18px 0 4px">
    <div class="eyebrow" style="justify-content:center">Set complete</div>
    <h2 style="margin-bottom:8px">${right} of ${s.items.length} clean.</h2>
    <p style="color:var(--ink-2);max-width:30em;margin:0 auto 18px">
      Estimated mastery of ${getSkill(s.skillId).name.toLowerCase()} moved ${
        delta >= 0 ? "up" : "down"
      } ${Math.abs(delta).toFixed(0)} points. The next review is scheduled from how this set felt, not from a fixed calendar.
    </p>
    <button class="btn" id="close-sheet">Back to the plan</button>
  </div>`;
}

function draw(ctx) {
  const s = ctx.practice;
  const root = document.getElementById("sheet-root");
  if (!s) {
    root.innerHTML = "";
    return;
  }
  const item = s.items[s.index];
  const finished = s.index >= s.items.length;
  const after = ctx.state.skills[s.skillId] ? masteryOf(ctx.state.skills[s.skillId]) : 0;

  root.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="Practice set">
    <div class="sheet-panel">
      <div class="sheet-head">
        <span class="meta">Practice · ${getDomain(getSkill(s.skillId).domain).name}</span>
        <button class="icon-btn" id="close-sheet" aria-label="Close practice">×</button>
      </div>
      ${finished ? summaryHTML(s, after) : questionHTML(s)}
    </div>
  </div>`;

  root.querySelectorAll("[data-choice]").forEach((btn) => {
    btn.addEventListener("click", () => {
      s.selected = Number(btn.dataset.choice);
      draw(ctx);
    });
  });
  root.querySelectorAll("[data-conf]").forEach((btn) => {
    btn.addEventListener("click", () => {
      s.confidence = Number(btn.dataset.conf);
      draw(ctx);
    });
  });
  const submit = root.querySelector("#submit-item");
  if (submit) {
    submit.addEventListener("click", () => {
      if (s.selected == null) return;
      const correct = s.selected === item.correctIndex;
      s.answered = { correct };
      s.results.push(correct);
      ctx.setState((state) =>
        recordAnswer(state, {
          skillId: s.skillId,
          item,
          choiceIndex: s.selected,
          confidence: s.confidence,
          source: "practice",
        }),
      );
      draw(ctx);
    });
  }
  const next = root.querySelector("#next-item");
  if (next) {
    next.addEventListener("click", () => {
      s.index += 1;
      s.selected = null;
      s.answered = null;
      s.confidence = 65;
      draw(ctx);
    });
  }
  root.querySelectorAll("#close-sheet").forEach((btn) => {
    btn.addEventListener("click", () => close(ctx));
  });
  if (!finished) {
    const first = root.querySelector("[data-choice]");
    first?.focus({ preventScroll: true });
  }
}
