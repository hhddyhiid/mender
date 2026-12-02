import { buildToday, upcoming } from "../../engine/schedule.js";
import { getDomain } from "../../engine/curriculum.js";
import { answeredToday, streakDays } from "../../engine/state.js";
import { currentMastery } from "../../engine/mastery.js";
import { esc, pct } from "../dom.js";
import { openPractice } from "../practice.js";

export function render(ctx) {
  const state = ctx.state;
  const now = Date.now();
  const plan = buildToday(state, now);
  const hasHistory = state.answers.length > 0 || state.sessions.length > 0;
  const up = upcoming(state, now).slice(0, 4);
  const doneToday = answeredToday(state, now);
  const streak = streakDays(state, now);

  const cards = plan.cards
    .map((card) => {
      const domain = getDomain(card.skill.domain);
      const mastery = state.skills[card.skillId] ? currentMastery(state.skills[card.skillId], now) : 0;
      return `<article class="plan-card">
        <span class="domain" style="color:${domain.color}">${esc(domain.name)}</span>
        <h3>${esc(card.skill.name)}</h3>
        <p class="reason">${esc(card.reason)}</p>
        <div class="meterline"><span style="width:${Math.round(mastery * 100)}%"></span></div>
        <div class="foot">
          <span class="count">${card.count} item${card.count === 1 ? "" : "s"} · ${
            state.skills[card.skillId] ? `${pct(mastery)} today` : "not yet measured"
          }</span>
          <button class="btn btn--sm" data-skill="${card.skillId}" data-count="${card.count}">Start</button>
        </div>
      </article>`;
    })
    .join("");

  const upcomingList = up.length
    ? `<div class="card card--flat" style="background:transparent;border-style:dashed">
        <div class="card-head"><h3 style="font-size:.95rem;font-family:var(--sans);font-weight:700">Coming back around</h3></div>
        <ul style="list-style:none;padding:0;margin:0;display:grid;gap:10px;font-size:.88rem;color:var(--ink-2)">
          ${up
            .map(
              (u) =>
                `<li style="display:flex;justify-content:space-between;gap:12px">
                  <span>${esc(u.name)}</span>
                  <span style="font-family:var(--mono);font-size:.72rem;color:var(--ink-3)">${
                    u.dueIn <= 0 ? "due now" : `in ${Math.ceil(u.dueIn)} d`
                  }</span>
                </li>`,
            )
            .join("")}
        </ul>
      </div>`
    : "";

  return `<div class="page">
    <div class="wrap">
      <div class="page-head">
        <div>
          <div class="eyebrow">Retrieval plan</div>
          <h1>Today’s plan</h1>
          <p>${hasHistory
            ? `Built from what you have answered, not from a calendar. ${doneToday} answered today${streak > 1 ? `, ${streak}-day streak` : ""}.`
            : "Nothing to schedule yet. Diagnose one mistake and the plan builds itself from the result."}</p>
        </div>
        <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
          <span class="chip">${plan.total} items · ~${plan.minutes} min</span>
          <a class="btn btn--ghost btn--sm" href="#/capture">New diagnosis</a>
        </div>
      </div>

      ${
        hasHistory
          ? `<div class="today-grid">${cards}</div>`
          : `<div class="empty"><b>No diagnosis yet</b>Bring one wrong answer and this page fills with the three or four things actually worth retrieving.<div style="margin-top:16px"><a class="btn btn--accent" href="#/capture">Diagnose a mistake</a></div></div>`
      }

      ${hasHistory ? `<div style="margin-top:26px;max-width:520px">${upcomingList}</div>` : ""}

      <div class="card card--flat" style="margin-top:34px;background:var(--paper-2)">
        <div class="card-head"><h3 style="font-size:.95rem;font-family:var(--sans);font-weight:700">How this list is ordered</h3><span class="meta">policy</span></div>
        <p style="font-size:.9rem;color:var(--ink-2);margin:0">
          Priority = weak mastery × decayed retention × how many topics the skill is blocking, plus a large bonus for anything diagnosed today.
          Items are generated fresh each time, with distractors aimed at the diagnosed belief, so recall cannot be faked by remembering the answer.
        </p>
      </div>
    </div>
  </div>`;
}

export function mount(ctx) {
  document.querySelectorAll("[data-skill]").forEach((btn) => {
    btn.addEventListener("click", () => {
      openPractice(ctx, { skillId: btn.dataset.skill, count: Number(btn.dataset.count) || 2 });
    });
  });
}
