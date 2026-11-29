/**
 * Converts Devanagari to a plain Roman spelling, so Hindi-script output
 * from Wispr can be matched against contacts saved in English letters.
 *
 * The output follows how the word is spoken, not a formal transliteration
 * scheme: silent "a"s are dropped (फ़रहान → "pharhaan", like "Farhan"),
 * because that is how people type the same name in Roman letters.
 * Roman text and digits pass through unchanged.
 */

const CONSONANTS: Record<string, string> = {
  "क": "k", "ख": "kh", "ग": "g", "घ": "gh", "ङ": "n",
  "च": "ch", "छ": "chh", "ज": "j", "झ": "jh", "ञ": "n",
  "ट": "t", "ठ": "th", "ड": "d", "ढ": "dh", "ण": "n",
  "त": "t", "थ": "th", "द": "d", "ध": "dh", "न": "n",
  "प": "p", "फ": "ph", "ब": "b", "भ": "bh", "म": "m",
  "य": "y", "र": "r", "ल": "l", "व": "v", "ळ": "l",
  "श": "sh", "ष": "sh", "स": "s", "ह": "h",
};

const VOWELS: Record<string, string> = {
  "अ": "a", "आ": "aa", "इ": "i", "ई": "ii", "उ": "u", "ऊ": "uu",
  "ऋ": "ri", "ए": "e", "ऐ": "ai", "ओ": "o", "औ": "au", "ऑ": "o", "ऍ": "e",
};

const VOWEL_SIGNS: Record<string, string> = {
  "ा": "aa", "ि": "i", "ी": "ii", "ु": "u", "ू": "uu", "ृ": "ri",
  "े": "e", "ै": "ai", "ो": "o", "ौ": "au", "ॉ": "o", "ॅ": "e",
};

const VIRAMA = "्";
const NUKTA = "़";
const SIGN_AFTER_VOWEL: Record<string, string> = {
  "ं": "n", // anusvara
  "ँ": "", // chandrabindu: nasal vowel, nothing to type
  "ः": "h", // visarga
};
const DIGITS = "०१२३४५६७८९";

/** A consonant and the vowel it carries ("inherent" = the unwritten "a"). */
interface ConsonantUnit {
  kind: "consonant";
  letters: string;
  vowel: string | "inherent" | "none";
  after: string;
  /** A nasal or visarga sits on the vowel, so the vowel is not silent. */
  vowelIsFixed: boolean;
  silent: boolean;
}
interface VowelUnit {
  kind: "vowel";
  letters: string;
  after: string;
}
interface OtherUnit {
  kind: "other";
  text: string;
}
type Unit = ConsonantUnit | VowelUnit | OtherUnit;

export function devanagariToRoman(text: string): string {
  const units = parse(text);
  let word: Unit[] = [];
  let out = "";
  for (const unit of units) {
    if (unit.kind === "other") {
      out += render(markSilentA(word)) + unit.text;
      word = [];
    } else {
      word.push(unit);
    }
  }
  return out + render(markSilentA(word));
}

function parse(text: string): Unit[] {
  // NFD splits letters like ज़ into ज + nukta, so one table covers both forms.
  const chars = [...text.normalize("NFD")];
  const units: Unit[] = [];
  const consonant = (letters: string): ConsonantUnit => ({
    kind: "consonant",
    letters,
    vowel: "inherent",
    after: "",
    vowelIsFixed: false,
    silent: false,
  });

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i]!;
    const last = units[units.length - 1];

    // ज्ञ is spoken "gy" (Gyaneshwar), not "jn".
    if (ch === "ज" && chars[i + 1] === VIRAMA && chars[i + 2] === "ञ") {
      units.push(consonant("gy"));
      i += 2;
    } else if (CONSONANTS[ch] !== undefined) {
      units.push(consonant(CONSONANTS[ch]));
    } else if (VOWEL_SIGNS[ch] !== undefined && last?.kind === "consonant") {
      last.vowel = VOWEL_SIGNS[ch];
    } else if (ch === VIRAMA && last?.kind === "consonant") {
      last.vowel = "none";
    } else if (ch === NUKTA) {
      // Dropped: क़/ज़/फ़ map to the plain letter.
    } else if (SIGN_AFTER_VOWEL[ch] !== undefined && last && last.kind !== "other") {
      last.after += SIGN_AFTER_VOWEL[ch];
      if (last.kind === "consonant") last.vowelIsFixed = true;
    } else if (VOWELS[ch] !== undefined) {
      units.push({ kind: "vowel", letters: VOWELS[ch], after: "" });
    } else {
      const digit = DIGITS.indexOf(ch);
      units.push({ kind: "other", text: digit >= 0 ? String(digit) : ch });
    }
  }
  return units;
}

/**
 * Simplified Hindi schwa deletion, applied right to left within one word:
 * - the final "a" is silent unless it follows a consonant cluster (मित्र → mitra);
 * - a middle "a" is silent between a vowel and a consonant that carries
 *   its own vowel (कमला → kamlaa).
 */
function markSilentA(word: Unit[]): Unit[] {
  const hasVowel = (u: Unit | undefined) =>
    u !== undefined &&
    (u.kind === "vowel" || (u.kind === "consonant" && u.vowel !== "none" && !u.silent));

  for (let i = word.length - 1; i > 0; i--) {
    const unit = word[i]!;
    if (unit.kind !== "consonant" || unit.vowel !== "inherent" || unit.vowelIsFixed) continue;
    const prev = word[i - 1]!;
    const next = word[i + 1];

    if (next === undefined) {
      const afterCluster = prev.kind === "consonant" && prev.vowel === "none";
      unit.silent = !afterCluster;
    } else {
      const nextCarriesVowel =
        next.kind === "consonant" && next.vowel !== "none" && !next.silent;
      unit.silent = hasVowel(prev) && nextCarriesVowel;
    }
  }
  return word;
}

function render(word: Unit[]): string {
  let out = "";
  for (const unit of word) {
    if (unit.kind === "other") {
      out += unit.text;
    } else if (unit.kind === "vowel") {
      out += unit.letters + unit.after;
    } else {
      const vowel =
        unit.vowel === "none" ? "" : unit.vowel === "inherent" ? (unit.silent ? "" : "a") : unit.vowel;
      out += unit.letters + vowel + unit.after;
    }
  }
  return out;
}
