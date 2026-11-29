/**
 * Similarity between two sound keys from `phoneticKey`, from 0 to 1.
 *
 * Weighted edit distance: differences that are common between spellings
 * or mishearings of the same Indian name cost less than a full edit.
 */

const VOWELS = new Set(["A", "I", "U"]);

/** Consonant pairs that get swapped in speech or spelling, with their cost. */
const CLOSE_CONSONANTS: Record<string, number> = {
  bv: 0.3, // Bengali v = b: Sourav / Saurabh
  fp: 0.5,
  bp: 0.6,
  dt: 0.6,
  gk: 0.6,
  jy: 0.6,
  mn: 0.5,
  lr: 0.6,
  cs: 0.6,
  cj: 0.6,
  dr: 0.7, // ड़ is a flapped d that sounds like r
};

function substitutionCost(x: string, y: string): number {
  if (x === y) return 0;
  if (VOWELS.has(x) && VOWELS.has(y)) return 0.5;
  const pair = x < y ? x + y : y + x;
  return CLOSE_CONSONANTS[pair] ?? 1;
}

function insertDeleteCost(c: string): number {
  if (c === "A") return 0.3; // an unspoken short "a"
  if (VOWELS.has(c) || c === "h" || c === "y") return 0.5;
  return 1;
}

// Cost tables by character code, so the inner loop does no string work.
const SUB = new Float64Array(128 * 128);
const INS = new Float64Array(128);
for (let x = 0; x < 128; x++) {
  INS[x] = insertDeleteCost(String.fromCharCode(x));
  for (let y = 0; y < 128; y++) SUB[x * 128 + y] = substitutionCost(String.fromCharCode(x), String.fromCharCode(y));
}
let rowA = new Float64Array(64);
let rowB = new Float64Array(64);

/** Weighted edit distance; returns Infinity as soon as it must exceed maxDist. */
function weightedDistance(a: string, b: string, maxDist = Infinity): number {
  const n = b.length;
  if (rowA.length < n + 1) { rowA = new Float64Array(2 * n + 2); rowB = new Float64Array(2 * n + 2); }
  let prev = rowA, cur = rowB;
  prev[0] = 0;
  for (let j = 1; j <= n; j++) prev[j] = prev[j - 1]! + INS[b.charCodeAt(j - 1) & 127]!;
  for (let i = 1; i <= a.length; i++) {
    const ca = a.charCodeAt(i - 1) & 127;
    const del = INS[ca]!;
    cur[0] = prev[0]! + del;
    let rowMin = cur[0]!;
    for (let j = 1; j <= n; j++) {
      const cb = b.charCodeAt(j - 1) & 127;
      let v = prev[j]! + del;
      const ins = cur[j - 1]! + INS[cb]!;
      if (ins < v) v = ins;
      const sub = prev[j - 1]! + SUB[ca * 128 + cb]!;
      if (sub < v) v = sub;
      cur[j] = v;
      if (v < rowMin) rowMin = v;
    }
    if (rowMin > maxDist) return Infinity; // every path to the end crosses this row
    const t = prev; prev = cur; cur = t;
  }
  return prev[n]!;
}

/** With atLeast > 0, any score below it may come back as 0 (faster). */
export function nameSimilarity(a: string, b: string, atLeast = 0): number {
  if (a === "" || b === "") return 0;
  if (a === b) return 1;
  const longest = Math.max(a.length, b.length);
  const maxDist = atLeast > 0 ? (1 - atLeast) * longest + 1e-9 : Infinity;
  const d = weightedDistance(a, b, maxDist);
  return d === Infinity ? 0 : Math.max(0, 1 - d / longest);
}

/** The most a short form can score, so it never counts as a sure match. */
export const PREFIX_CAP = 0.8;
const MIN_PREFIX_LENGTH = 3;

/**
 * Scores one key as a short form of the other (Harsh → Harshvardhan),
 * by comparing it with the start of the longer key. Capped at PREFIX_CAP.
 */
export function prefixSimilarity(a: string, b: string, atLeast = 0): number {
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  if (short.length < MIN_PREFIX_LENGTH || short.length === long.length) return 0;
  return PREFIX_CAP * nameSimilarity(short, long.slice(0, short.length), atLeast / PREFIX_CAP);
}
