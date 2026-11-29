/**
 * Reduces a name to a sound key, so that spellings people use for the
 * same Indian name collapse to one string:
 *   Saurabh, Sourabh, सौरभ          → "sUrAb"
 *   Dnyaneshwar, Gyaneshwar, ज्ञानेश्वर → "gyAnIsvAr"
 *
 * Consonants stay lowercase. Vowels collapse into three classes:
 *   A = a / aa,  I = i / ee / e / ai,  U = u / oo / o / au / ou
 * The key is meant to be compared with `nameSimilarity`, which tolerates
 * the differences that are left (an extra "a", b vs v, and so on).
 */

import { devanagariToRoman } from "./devanagari";

const DEVANAGARI = /[\u0900-\u097F]/;

export function phoneticKey(word: string): string {
  let s = DEVANAGARI.test(word) ? devanagariToRoman(word) : word;
  s = s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // ā → a
    .toLowerCase()
    .replace(/[^a-z]/g, "");
  if (s === "") return "";

  // Marathi ज्ञ: Dnyaneshwar / Gnaneshwar / Gyaneshwar.
  s = s.replace(/^(dny|gny|jny|gn|jn)(?=[aeiou])/, "gy");
  // Lakshmi / Laxmi.
  s = s.replace(/ksh/g, "ks").replace(/x/g, "ks");
  // A lone "c" is a k sound (Vicky); "ch" / "chh" become "c" (Chaitanya).
  s = s.replace(/ck/g, "k").replace(/c(?!h)/g, "k");
  s = s.replace(/chh/g, "c").replace(/ch/g, "c");
  // sh and s are used interchangeably (Shreya / Sreya).
  s = s.replace(/sh/g, "s");
  // फ is typed both ways (Farhan / Pharhan).
  s = s.replace(/ph/g, "f");
  // Drop aspiration: Bhattacharya / Battacharya, Sidharth / Sidarth.
  // Not "rh": the h in Farhan is a real sound.
  s = s.replace(/([kgjtdb])h/g, "$1");
  // Letters Hindi speakers swap freely.
  s = s.replace(/q/g, "k").replace(/z/g, "j").replace(/w/g, "v");
  // A "y" that ends a syllable is a vowel (Sunny / Suni).
  s = s.replace(/(?<=[^aeiou])y(?![aeiou])/g, "i");
  // Doubled letters sound single (Bhatt / Bhat).
  s = s.replace(/([b-df-hj-np-tv-z])\1+/g, "$1");
  // Collapse each vowel run into one class.
  s = s.replace(/[aeiou]+/g, (run) => (/^a+$/.test(run) ? "A" : /[ou]/.test(run) ? "U" : "I"));
  // The final "a" is often not written or not said (Pooja / Pooj, Sharma / Sharm).
  s = s.replace(/(?<=[a-z])A$/, "");
  return s;
}
