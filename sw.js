/* Mender offline shell.
   Navigation and assets are network-first with a cache fallback, so a new
   deploy is picked up on the next load while the app still opens offline.
   Bump CACHE when the asset list changes. */

const CACHE = "mender-v3";
const ASSETS = [
  "./",
  "./index.html",
  "./assets/styles.css",
  "./assets/manifest.webmanifest",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
  "./app/main.js",
  "./app/ui/dom.js",
  "./app/ui/charts.js",
  "./app/ui/practice.js",
  "./app/ui/samples.js",
  "./app/ui/views/home.js",
  "./app/ui/views/capture.js",
  "./app/ui/views/diagnose.js",
  "./app/ui/views/plan.js",
  "./app/ui/views/progress.js",
  "./app/ui/views/method.js",
  "./app/ui/views/demo.js",
  "./app/ui/views/lab.js",
  "./app/engine/rng.js",
  "./app/engine/curriculum.js",
  "./app/engine/templates.js",
  "./app/engine/belief.js",
  "./app/engine/diagnose.js",
  "./app/engine/student.js",
  "./app/engine/mastery.js",
  "./app/engine/schedule.js",
  "./app/engine/state.js",
  "./app/engine/report.js",
  "./app/engine/mistake.js",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(ASSETS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(() =>
        caches
          .match(request)
          .then((hit) => hit ?? (request.mode === "navigate" ? caches.match("./index.html") : undefined)),
      ),
  );
});
