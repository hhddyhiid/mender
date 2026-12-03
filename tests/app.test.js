// Guards the promises a judge (or a user) can check from the files: it works
// offline, it talks to nothing at runtime, it installs, and it is reachable
// with a keyboard and a screen reader.

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { dirname, join, resolve, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

test("the web app manifest is installable and its icons exist", () => {
  const manifest = JSON.parse(read("assets/manifest.webmanifest"));
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.start_url, "./");
  assert.ok(manifest.name && manifest.short_name);
  assert.ok(manifest.icons.length >= 2);
  for (const icon of manifest.icons) {
    assert.ok(existsSync(join(root, icon.src)), `missing icon ${icon.src}`);
    assert.match(icon.type, /^image\/png$/);
  }
  assert.match(read("index.html"), /<link rel="manifest" href="assets\/manifest\.webmanifest" \/>/);
});

test("everything the app loads is in the offline cache list", () => {
  const sw = read("sw.js");
  const listed = new Set(
    [...sw.matchAll(/"\.\/([^"]+)"/g)].map((m) => m[1]).filter((p) => !p.endsWith("/")),
  );
  const missing = walk(join(root, "app"))
    .map((f) => relative(root, f))
    .filter((f) => f.endsWith(".js") && !listed.has(f));
  for (const asset of ["assets/styles.css", "assets/manifest.webmanifest", "index.html"]) {
    if (!listed.has(asset)) missing.push(asset);
  }
  assert.deepEqual(missing, [], `not cached: ${missing.join(", ")}`);
  const stale = [...listed].filter((p) => !existsSync(join(root, p)));
  assert.deepEqual(stale, [], `cached but absent: ${stale.join(", ")}`);
});

test("the running app talks to no server", () => {
  const banned = [
    /\bfetch\s*\(/,
    /XMLHttpRequest/,
    /new\s+WebSocket/,
    /navigator\.sendBeacon/,
    /EventSource/,
    /import\s*\(\s*["']https?:/,
  ];
  const offenders = [];
  for (const file of walk(join(root, "app"))) {
    const source = readFileSync(file, "utf8");
    for (const pattern of banned) {
      if (pattern.test(source)) offenders.push(`${relative(root, file)} matches ${pattern}`);
    }
  }
  assert.deepEqual(offenders, []);
});

test("pages have a heading, a language and a way past the navigation", () => {
  const html = read("index.html");
  assert.match(html, /<html lang="en">/);
  assert.match(html, /class="skip-link" href="#view"/);
  assert.match(html, /<noscript>/);

  const views = walk(join(root, "app/ui/views")).filter((f) => f.endsWith(".js"));
  for (const view of views) {
    const source = readFileSync(view, "utf8");
    const h1 = (source.match(/<h1[\s>]/g) ?? []).length;
    assert.ok(h1 >= 1, `${relative(root, view)} renders no h1`);
  }
});

test("interactive elements carry an accessible name", () => {
  const files = [...walk(join(root, "app/ui")), join(root, "index.html")];
  const problems = [];
  for (const file of files) {
    const source = readFileSync(file, "utf8");
    for (const match of source.matchAll(/<button\b[^>]*>([\s\S]*?)<\/button>/g)) {
      const [full, inner] = match;
      const hasLabel = /aria-label=|title=/.test(full);
      const text = inner.replace(/<[^>]+>/g, "").replace(/\$\{[^}]*\}/g, "label").trim();
      if (!hasLabel && text.length < 2) problems.push(`${relative(root, file)}: button without a name`);
    }
    for (const match of source.matchAll(/<img\b[^>]*>/g)) {
      if (!/alt=/.test(match[0])) problems.push(`${relative(root, file)}: img without alt`);
    }
  }
  assert.deepEqual([...new Set(problems)], []);
});

test("text colours meet WCAG AA on the paper background", () => {
  const luminance = (hex) => {
    const value = hex.replace("#", "");
    const channels = [0, 2, 4].map((i) => parseInt(value.slice(i, i + 2), 16) / 255);
    const linear = channels.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
  };
  const ratio = (a, b) => {
    const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
    return (x + 0.05) / (y + 0.05);
  };
  const css = read("assets/styles.css");
  const token = (name) => css.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`))[1];
  const paper = token("paper");
  const paper2 = token("paper-2");
  for (const name of ["ink", "ink-2", "ink-3", "accent-ink", "teal", "violet", "gold", "warn"]) {
    const value = token(name);
    for (const bg of [paper, paper2]) {
      const r = ratio(value, bg);
      assert.ok(r >= 4.5, `--${name} (${value}) on ${bg} is ${r.toFixed(2)}:1`);
    }
  }
});
