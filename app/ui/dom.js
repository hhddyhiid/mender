export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

export function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export const pct = (x) => `${Math.round(x * 100)}%`;

export function dayLabel(t, now = Date.now()) {
  const d = new Date(t);
  const days = Math.round((now - t) / 86400000);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 7) return `${days} days ago`;
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function toast(message) {
  const node = document.getElementById("toast");
  if (!node) return;
  node.textContent = message;
  node.classList.add("is-on");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => node.classList.remove("is-on"), 2400);
}

export function announce(message) {
  let live = document.getElementById("live-region");
  if (!live) {
    live = document.createElement("div");
    live.id = "live-region";
    live.className = "sr-only";
    live.setAttribute("aria-live", "polite");
    document.body.appendChild(live);
  }
  live.textContent = "";
  setTimeout(() => {
    live.textContent = message;
  }, 60);
}

/** Fill every element with data-fill="key" from a map of already-safe HTML. */
export function fill(root, map) {
  for (const [key, value] of Object.entries(map)) {
    const node = root.querySelector(`[data-fill="${key}"]`);
    if (node) node.innerHTML = value;
  }
}
