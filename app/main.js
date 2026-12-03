import { loadState, saveState, answeredToday, streakDays } from "./engine/state.js";
import * as home from "./ui/views/home.js";
import * as capture from "./ui/views/capture.js";
import * as diagnose from "./ui/views/diagnose.js";
import * as plan from "./ui/views/plan.js";
import * as progress from "./ui/views/progress.js";
import * as method from "./ui/views/method.js";
import * as demo from "./ui/views/demo.js";
import * as lab from "./ui/views/lab.js";
import { closeSheet } from "./ui/practice.js";

const ROUTES = {
  "": home,
  capture,
  diagnose,
  plan,
  progress,
  method,
  demo,
  lab,
};

const TITLES = {
  "": "Mender — the tutor that starts from what you got wrong",
  capture: "Diagnose a mistake · Mender",
  diagnose: "Diagnosis · Mender",
  plan: "Today’s plan · Mender",
  progress: "Progress · Mender",
  method: "Method · Mender",
  demo: "Watch it diagnose · Mender",
  lab: "Benchmark · Mender",
};

const view = document.getElementById("view");
const headerMeta = document.getElementById("header-meta");

const ctx = {
  state: loadState(window.localStorage),
  pending: null,
  diag: null,
  practice: null,

  setState(updater) {
    const next = typeof updater === "function" ? updater(this.state) : updater;
    this.state = next;
    saveState(window.localStorage, next);
    updateHeader();
  },

  navigate(hash) {
    if (location.hash === hash) {
      render();
    } else {
      location.hash = hash;
    }
  },

  rerender(scroll = true) {
    render({ keepScroll: !scroll });
  },
};

function updateHeader() {
  if (!headerMeta) return;
  const today = answeredToday(ctx.state);
  const streak = streakDays(ctx.state);
  headerMeta.innerHTML = `<span class="pulse"></span><span>${today} today · ${streak} day${streak === 1 ? "" : "s"}</span>`;
}

function routeFromHash() {
  const raw = location.hash.replace(/^#\/?/, "");
  const [name] = raw.split("?");
  return name || "";
}

function setNav(name) {
  const target = name === "diagnose" ? "capture" : name;
  document.querySelectorAll("[data-nav]").forEach((link) => {
    if (link.dataset.nav === target) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
}

let lastRoute = null;
let lastMod = null;

function render({ keepScroll = false } = {}) {
  let name = routeFromHash();
  if (name === "diagnose" && !ctx.diag && !ctx.pending) {
    location.hash = "#/capture";
    return;
  }
  const mod = ROUTES[name] ?? home;
  const y = window.scrollY;
  const changedRoute = name !== lastRoute;
  if (changedRoute && typeof lastMod?.teardown === "function") lastMod.teardown();
  lastRoute = name;
  lastMod = mod;

  closeSheet(ctx, { silent: true });
  view.innerHTML = mod.render(ctx);
  if (changedRoute && TITLES[name]) document.title = TITLES[name];
  view.classList.toggle("animate-in", changedRoute);
  setNav(name === "" ? "" : name);
  updateHeader();
  // Restore the scroll position before the view mounts, so a view that wants to
  // scroll somewhere of its own (the demo's verdict) is not overridden.
  if (!keepScroll) window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  else window.scrollTo({ top: y, left: 0, behavior: "auto" });
  if (typeof mod.mount === "function") mod.mount(ctx);
  if (changedRoute) {
    // A hash navigation replaces the page; move focus there so a screen reader
    // (or a keyboard user) lands on the new content instead of staying behind.
    view.focus({ preventScroll: true });
  }
}

window.addEventListener("hashchange", () => render());

// Sheet host
const sheetRoot = document.createElement("div");
sheetRoot.id = "sheet-root";
document.body.appendChild(sheetRoot);

updateHeader();
render();

if ("serviceWorker" in navigator && location.protocol === "https:") {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}

window.Mender = { ctx, version: "1.0.0" };
