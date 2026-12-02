// Guards the kind of failure a static site only shows in the browser:
// an import specifier that resolves to a file that is not there.

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { dirname, resolve, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      if (name === "node_modules" || name.startsWith(".")) continue;
      walk(full, out);
    } else if (name.endsWith(".js") || name.endsWith(".mjs")) {
      out.push(full);
    }
  }
  return out;
}

test("every relative import resolves to a real file", () => {
  const files = [...walk(join(root, "app")), join(root, "sw.js")].filter((f) => f.endsWith(".js"));
  const missing = [];
  for (const file of files) {
    const source = readFileSync(file, "utf8");
    const specifiers = [...source.matchAll(/from\s+["']([^"']+)["']/g)].map((m) => m[1]);
    for (const spec of specifiers) {
      if (!spec.startsWith(".")) continue;
      const target = resolve(dirname(file), spec);
      if (!existsSync(target)) missing.push(`${relative(root, file)} → ${spec}`);
    }
  }
  assert.deepEqual(missing, []);
});

test("the service worker's asset list matches files on disk", () => {
  const sw = readFileSync(join(root, "sw.js"), "utf8");
  const listed = [...sw.matchAll(/"(\.\/[^"]+)"/g)]
    .map((m) => m[1])
    .filter((p) => p !== "./" && !p.endsWith("/"));
  const missing = listed.filter((p) => !existsSync(resolve(root, p.replace("./", ""))));
  assert.deepEqual(missing, []);
});
