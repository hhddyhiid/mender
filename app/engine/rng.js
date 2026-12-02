// Deterministic pseudo-random numbers.
// Mender runs fully offline; seeded randomness keeps a session reproducible so a
// diagnosis can be replayed and unit-tested exactly.

export function hashSeed(seed) {
  const s = String(seed ?? "");
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function makeRng(seed = "mender") {
  let a = typeof seed === "number" ? seed >>> 0 : hashSeed(seed);
  if (a === 0) a = 0x9e3779b9;

  const next = () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const int = (min, max) => {
    if (max < min) throw new Error(`bad range ${min}..${max}`);
    return min + Math.floor(next() * (max - min + 1));
  };

  const pick = (list) => list[int(0, list.length - 1)];

  const shuffle = (list) => {
    const out = list.slice();
    for (let i = out.length - 1; i > 0; i -= 1) {
      const j = int(0, i);
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };

  return { next, int, pick, shuffle };
}
