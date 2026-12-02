/**
 * Deterministic PRNG (SplitMix32 / Mulberry32), FNV-1a hashing,
 * and PRTS deterministic Share Code codec.
 */

export function fnv1a32(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function createSeededPRNG(seedInput) {
  let a = typeof seedInput === 'string' ? fnv1a32(seedInput) : (seedInput >>> 0);
  // Mix initial seed with SplitMix32
  a = (a + 0x9e3779b9) >>> 0;
  let z = a;
  z = Math.imul(z ^ (z >>> 16), 0x85ebca6b) >>> 0;
  z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35) >>> 0;
  a = (z ^ (z >>> 16)) >>> 0;

  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

export function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

export function weightedPickIndex(weights, r = Math.random()) {
  let total = 0;
  for (let i = 0; i < weights.length; i++) total += weights[i];
  if (total <= 0) return 0;
  let threshold = r * total;
  for (let i = 0; i < weights.length; i++) {
    threshold -= weights[i];
    if (threshold <= 0) return i;
  }
  return weights.length - 1;
}

/**
 * Deterministic PRTS Share Code:
 * Encodes person ID (0..1_000_000_000) and age/record phase (14..85)
 * with a 2-char base36 checksum: PRTS-XXXXXX-AA-CC
 */
export function encodeShareCode(id, age) {
  const idPart = Math.max(0, Math.floor(id)).toString(36).toUpperCase().padStart(6, '0');
  const agePart = Math.max(0, Math.floor(age)).toString(36).toUpperCase().padStart(2, '0');
  const chk = (fnv1a32(`PRTS:${idPart}:${agePart}`) % 1296).toString(36).toUpperCase().padStart(2, '0');
  return `PRTS-${idPart}-${agePart}-${chk}`;
}

export function decodeShareCode(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const cleaned = raw.trim().toUpperCase().replace(/\s+/g, '');
  const m = cleaned.match(/^PRTS-([0-9A-Z]{6})-([0-9A-Z]{2})-([0-9A-Z]{2})$/);
  if (!m) return null;
  const [, idPart, agePart, chk] = m;
  const expected = (fnv1a32(`PRTS:${idPart}:${agePart}`) % 1296).toString(36).toUpperCase().padStart(2, '0');
  if (chk !== expected) return null;
  const id = parseInt(idPart, 36);
  const age = parseInt(agePart, 36);
  if (!Number.isFinite(id) || id < 0 || id > 1_000_000_001) return null;
  if (!Number.isFinite(age) || age < 0 || age > 999) return null;
  return { id, age };
}
