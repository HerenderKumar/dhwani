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

function weightedDistance(a: string, b: string): number {
  let prev = new Array<number>(b.length + 1);
  prev[0] = 0;
  for (let j = 1; j <= b.length; j++) prev[j] = prev[j - 1]! + insertDeleteCost(b[j - 1]!);

  for (let i = 1; i <= a.length; i++) {
    const cur = new Array<number>(b.length + 1);
    cur[0] = prev[0]! + insertDeleteCost(a[i - 1]!);
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(
        prev[j]! + insertDeleteCost(a[i - 1]!),
        cur[j - 1]! + insertDeleteCost(b[j - 1]!),
        prev[j - 1]! + substitutionCost(a[i - 1]!, b[j - 1]!),
      );
    }
    prev = cur;
  }
  return prev[b.length]!;
}

export function nameSimilarity(a: string, b: string): number {
  if (a === "" || b === "") return 0;
  if (a === b) return 1;
  const longest = Math.max(a.length, b.length);
  return Math.max(0, 1 - weightedDistance(a, b) / longest);
}

/** The most a short form can score, so it never counts as a sure match. */
export const PREFIX_CAP = 0.8;
const MIN_PREFIX_LENGTH = 3;

/**
 * Scores one key as a short form of the other (Harsh → Harshvardhan),
 * by comparing it with the start of the longer key. Capped at PREFIX_CAP.
 */
export function prefixSimilarity(a: string, b: string): number {
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  if (short.length < MIN_PREFIX_LENGTH || short.length === long.length) return 0;
  return PREFIX_CAP * nameSimilarity(short, long.slice(0, short.length));
}
