/**
 * Splits a Wispr transcript into words and finds the stretches of one to
 * four words that could be a contact's name.
 */

import { devanagariToRoman } from "./devanagari";
import { COMMAND_WORDS, MESSAGE_START, MESSAGE_VERBS, canonicalWord } from "./words";

export interface Token {
  /** The word as Wispr wrote it. */
  text: string;
  /** Lowercase Roman form used for matching. */
  roman: string;
  /** Position in the transcript, counted in words. */
  index: number;
}

export interface Span {
  tokens: Token[];
  /** Index of the first word. */
  start: number;
  /** Index after the last word. */
  end: number;
  /** The words as Wispr wrote them. */
  text: string;
}

export const MAX_SPAN_WORDS = 4;

const DEVANAGARI = /[\u0900-\u097F]/;
const HAS_DIGIT = /\p{N}/u;

export function tokenize(text: string): Token[] {
  return text
    .split(/[^\p{L}\p{M}\p{N}]+/u)
    .filter((word) => word !== "")
    .map((word, index) => ({ text: word, roman: toRoman(word), index }));
}

function toRoman(word: string): string {
  const roman = DEVANAGARI.test(word) ? devanagariToRoman(word) : word;
  const plain = roman.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  return canonicalWord(plain);
}

function canBeInName(token: Token): boolean {
  return !COMMAND_WORDS.has(token.roman) && !HAS_DIGIT.test(token.roman);
}

/**
 * In "Shreya ko message karo ki main late aaunga", the words after "ki"
 * are the message, not a recipient. Returns where that text begins.
 */
function messageTextStart(tokens: Token[]): number {
  let sawMessageVerb = false;
  for (const token of tokens) {
    if (sawMessageVerb && MESSAGE_START.has(token.roman)) return token.index;
    if (MESSAGE_VERBS.has(token.roman)) sawMessageVerb = true;
  }
  return tokens.length;
}

export function nameSpans(tokens: Token[]): Span[] {
  const limit = messageTextStart(tokens);
  const spans: Span[] = [];
  for (let start = 0; start < limit; start++) {
    for (let end = start + 1; end <= Math.min(limit, start + MAX_SPAN_WORDS); end++) {
      if (!canBeInName(tokens[end - 1]!)) break;
      const words = tokens.slice(start, end);
      spans.push({ tokens: words, start, end, text: words.map((t) => t.text).join(" ") });
    }
  }
  return spans;
}
