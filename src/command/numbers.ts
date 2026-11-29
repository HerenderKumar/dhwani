/**
 * Amounts in a command ("500", "paanch sau", "dedh hazaar", "two thousand")
 * and amounts back into words for read-backs.
 *
 * Works on the lowercase Roman words from `tokenize`, so Devanagari has
 * already been converted (पाँच सौ → "paach sau").
 */

import { phoneticKey } from "../names/phonetic";

/** Hindi number words 1–99, in the spelling used for read-backs. */
export const HINDI_NUMBERS: readonly string[] = [
  "",
  "ek", "do", "teen", "chaar", "paanch", "chhah", "saat", "aath", "nau", "das",
  "gyaarah", "baarah", "terah", "chaudah", "pandrah", "solah", "satrah", "athaarah", "unnees", "bees",
  "ikkees", "baaees", "teyees", "chaubees", "pachchees", "chhabbees", "sattaees", "atthaees", "untees", "tees",
  "ikattees", "battees", "taintees", "chauntees", "paintees", "chhattees", "saintees", "adtees", "untaalees", "chaalees",
  "iktaalees", "bayaalees", "taintaalees", "chavaalees", "paintaalees", "chhiyaalees", "saintaalees", "adtaalees", "unchaas", "pachaas",
  "ikyaavan", "baavan", "tirpan", "chauvan", "pachpan", "chhappan", "sattaavan", "atthaavan", "unsath", "saath",
  "iksath", "baasath", "tirsath", "chaunsath", "painsath", "chhiyaasath", "sadsath", "adsath", "unhattar", "sattar",
  "ikhattar", "bahattar", "tihattar", "chauhattar", "pachhattar", "chhihattar", "sathattar", "athhattar", "unaasi", "assi",
  "ikyaasi", "bayaasi", "tiraasi", "chauraasi", "pachaasi", "chhiyaasi", "sattaasi", "athaasi", "navaasi", "nabbe",
  "ikyaanve", "baanve", "tiraanve", "chauraanve", "pachaanve", "chhiyaanve", "sattaanve", "atthaanve", "ninyaanve",
];

/** Other common spellings, checked before the sound-key lookup. */
const EXTRA_SPELLINGS: Record<string, number> = {
  char: 4, panch: 5, paach: 5, pach: 5, chhe: 6, che: 6, chah: 6, chhey: 6, sat: 7, ath: 8, nao: 9, dus: 10,
  gyara: 11, gyarah: 11, igyarah: 11, bara: 12, barah: 12, tera: 13, chauda: 14, pandra: 15, sola: 16, satra: 17,
  athara: 18, atharah: 18, attharah: 18, unnis: 19, unis: 19, bis: 20, ikkis: 21, bais: 22, teis: 23, teyis: 23,
  chaubis: 24, pachis: 25, pacchis: 25, pachees: 25, chhabis: 26, sattais: 27, athais: 28, untis: 29, tis: 30,
  battis: 32, chhattis: 36, chalis: 40, chalees: 40, pachas: 50, sath: 60, nabbey: 90, ninyanve: 99, ninanve: 99,
};

const ENGLISH_NUMBERS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17,
  eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60,
  seventy: 70, eighty: 80, ninety: 90,
};

/** Words that multiply what came before them. "so" counts only after a number. */
const MULTIPLIERS: Record<string, number> = {
  sau: 100, sao: 100, so: 100, hundred: 100,
  hazaar: 1000, hazar: 1000, hajar: 1000, hajaar: 1000, hazzar: 1000, thousand: 1000,
  lakh: 100000, laakh: 100000, lac: 100000, lakhs: 100000,
  crore: 10000000, karod: 10000000, karor: 10000000,
};

/** dedh = 1½, dhai = 2½ */
const FRACTIONS: Record<string, number> = {
  dedh: 1.5, derh: 1.5, dhed: 1.5, dhai: 2.5, dhaai: 2.5, dhaaii: 2.5, adhai: 2.5, arhai: 2.5,
};

/** saadhe X = X + ½, sava X = X + ¼, paune X = X − ¼ */
const MODIFIERS: Record<string, number> = {
  saadhe: 0.5, sadhe: 0.5, saade: 0.5, sava: 0.25, savaa: 0.25, sawa: 0.25,
  paune: -0.25, pone: -0.25, paun: -0.25,
};

const CURRENCY = new Set(["rupaye", "rupay", "rupaiye", "rupiya", "rupye", "rupee", "rupees", "rs", "inr"]);

const EXACT = new Map<string, number>();
const BY_KEY = new Map<string, number>();
HINDI_NUMBERS.forEach((word, value) => {
  if (value === 0) return;
  EXACT.set(word, value);
  const key = phoneticKey(word);
  if (!BY_KEY.has(key)) BY_KEY.set(key, value);
});
for (const [word, value] of Object.entries(EXTRA_SPELLINGS)) EXACT.set(word, value);
for (const [word, value] of Object.entries(ENGLISH_NUMBERS)) EXACT.set(word, value);

/** The value of a number word or digits, or undefined. Doesn't apply context rules. */
export function numberValue(word: string): number | undefined {
  if (/^\d+$/.test(word)) return Number(word);
  const exact = EXACT.get(word);
  if (exact !== undefined) return exact;
  if (word.length < 3 || word in MULTIPLIERS || CURRENCY.has(word)) return undefined;
  return BY_KEY.get(phoneticKey(word));
}

export interface AmountMatch {
  value: number;
  /** Index of the first word of the amount. */
  start: number;
  /** Index after the last word, including a trailing "rupaye". */
  end: number;
  /** True if the amount used digits, a multiplier or a currency word. */
  strong: boolean;
}

type Kind = "digits" | "number" | "small" | "fraction" | "modifier" | "multiplier" | "currency" | "none";

function kindAt(words: readonly string[], i: number, inPhrase: boolean): Kind {
  const w = words[i]!;
  if (/^\d+$/.test(w)) return "digits";
  if (w in FRACTIONS) return "fraction";
  if (w in MODIFIERS) return "modifier";
  if (CURRENCY.has(w)) return inPhrase ? "currency" : "none";
  if (w in MULTIPLIERS) return w === "so" && !inPhrase ? "none" : "multiplier";
  const value = numberValue(w);
  if (value === undefined) return "none";
  if (value >= 10) return "number";
  // Small numbers count only before a multiplier or "rupaye", or after
  // "twenty"…"ninety": "do" in "bhej do" isn't 2, but "do sau" is 200.
  const next = words[i + 1];
  if (next !== undefined && (next in MULTIPLIERS || CURRENCY.has(next))) return "small";
  const prev = words[i - 1];
  if (inPhrase && prev !== undefined && EN_TENS.includes(prev) && prev !== "") return "small";
  return "none";
}

/** Every amount phrase in the words, in order. */
export function findAmounts(words: readonly string[]): AmountMatch[] {
  const found: AmountMatch[] = [];
  let i = 0;
  while (i < words.length) {
    if (kindAt(words, i, false) === "none") {
      i++;
      continue;
    }
    const start = i;
    let total = 0;
    let current = 0;
    let modifier = 0;
    let strong = false;
    let hasValue = false;
    while (i < words.length) {
      const kind = kindAt(words, i, i > start);
      if (kind === "none") break;
      const w = words[i]!;
      if (kind === "digits" || kind === "number" || kind === "small") {
        current += numberValue(w)! + modifier;
        modifier = 0;
        hasValue = true;
        if (kind === "digits") strong = true;
      } else if (kind === "fraction") {
        current += FRACTIONS[w]!;
        hasValue = true;
      } else if (kind === "modifier") {
        modifier = MODIFIERS[w]!;
      } else if (kind === "multiplier") {
        const m = MULTIPLIERS[w]!;
        if (current === 0) current = 1;
        if (m === 100) current *= 100;
        else {
          total += current * m;
          current = 0;
        }
        hasValue = true;
        strong = true;
      } else if (kind === "currency") {
        strong = true;
        i++;
        break; // "rupaye" ends the amount
      }
      i++;
    }
    if (hasValue) found.push({ value: Math.round((total + current) * 100) / 100, start, end: i, strong });
    if (i === start) i++;
  }
  return found;
}

/**
 * The amount the user meant: the last strong phrase (so "500, sorry, 600"
 * gives 600), or a lone word like "pachaas" if there's nothing stronger.
 */
export function pickAmount(words: readonly string[]): AmountMatch | undefined {
  const all = findAmounts(words);
  const strong = all.filter((a) => a.strong);
  if (strong.length > 0) return strong[strong.length - 1];
  return all.length > 0 ? all[all.length - 1] : undefined;
}

function hindiUnder100(n: number): string {
  return HINDI_NUMBERS[n] ?? String(n);
}

/** 1500 → "ek hazaar paanch sau" */
export function hindiWords(amount: number): string {
  let n = Math.round(amount);
  if (n === 0) return "shunya";
  const parts: string[] = [];
  const crore = Math.floor(n / 10000000);
  n %= 10000000;
  const lakh = Math.floor(n / 100000);
  n %= 100000;
  const thousand = Math.floor(n / 1000);
  n %= 1000;
  const hundred = Math.floor(n / 100);
  n %= 100;
  if (crore) parts.push(`${hindiUnder100(crore)} crore`);
  if (lakh) parts.push(`${hindiUnder100(lakh)} lakh`);
  if (thousand) parts.push(`${hindiUnder100(thousand)} hazaar`);
  if (hundred) parts.push(`${hindiUnder100(hundred)} sau`);
  if (n) parts.push(hindiUnder100(n));
  return parts.join(" ");
}

const EN_UNITS = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve",
  "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const EN_TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];

function englishUnder100(n: number): string {
  if (n < 20) return EN_UNITS[n]!;
  const units = n % 10;
  return EN_TENS[Math.floor(n / 10)]! + (units ? `-${EN_UNITS[units]}` : "");
}

/** 1500 → "one thousand five hundred", 100000 → "one lakh" */
export function englishWords(amount: number): string {
  let n = Math.round(amount);
  if (n === 0) return "zero";
  const parts: string[] = [];
  const crore = Math.floor(n / 10000000);
  n %= 10000000;
  const lakh = Math.floor(n / 100000);
  n %= 100000;
  const thousand = Math.floor(n / 1000);
  n %= 1000;
  const hundred = Math.floor(n / 100);
  n %= 100;
  if (crore) parts.push(`${englishUnder100(crore)} crore`);
  if (lakh) parts.push(`${englishUnder100(lakh)} lakh`);
  if (thousand) parts.push(`${englishUnder100(thousand)} thousand`);
  if (hundred) parts.push(`${EN_UNITS[hundred]} hundred`);
  if (n) parts.push(englishUnder100(n));
  return parts.join(" ");
}

/** 100000 → "₹1,00,000" */
export function formatRupees(amount: number): string {
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}
