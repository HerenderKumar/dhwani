/**
 * Works out which contacts a Wispr transcript could mean.
 *
 * Offline, once per contact list: every contact is stored under each part
 * of its name ("Sharma Ji Plumber" → "Sharma", "Sharma Ji", "Plumber", …),
 * with a sound key for each part.
 *
 * Per command: every 1–4 word stretch of the transcript is compared by
 * sound with every stored part. No name detector and no LLM call, so it is
 * fast and gives the same answer every time.
 */

import { phoneticKey } from "./phonetic";
import { nameSimilarity, prefixSimilarity } from "./similarity";
import { MAX_SPAN_WORDS, nameSpans, tokenize, type Span, type Token } from "./transcript";
import { isHonorific } from "./words";

export interface Contact {
  id: string;
  /** The name as saved in the phone. */
  name: string;
  /** Other names for the same person: nicknames, LLM-generated spellings. */
  aliases?: string[];
}

export interface Candidate {
  contact: Contact;
  /** Ranking score: similarity, raised when more of the contact's name matched. */
  score: number;
  /** 0 to 1: how close the transcript's words sound to the contact. */
  similarity: number;
  /** The words in the transcript that matched. */
  span: Span;
  /** The part of the contact's name that matched ("Sharma Ji", "Subramanian"). */
  alias: string;
  /** "short-form" when the match was Harsh for Harshvardhan, or the reverse. */
  how: "sound" | "short-form";
}

interface Keys {
  /** Sound key without titles: "Sharma Ji" → key of "Sharma". */
  coreKey: string;
  /** Sound key with titles, for when Wispr fuses them ("Sharmaji"). */
  fullKey: string;
  /** How many name words (not titles) the key covers. */
  coreWords: number;
}

interface StoredForm extends Keys {
  contact: Contact;
  display: string;
}

export interface ContactIndex {
  forms: StoredForm[];
}

/** More than a handful of options confuses people (Pusateri et al. 2024). */
const MAX_CANDIDATES = 3;
const MIN_SIMILARITY = 0.5;
/** Score raise per extra name word matched: "Rahul Office" beats "Rahul". */
const LONGER_MATCH_BONUS = 0.1;
const MIN_KEY_LENGTH = 2;

function keysFor(words: Token[]): Keys {
  const nameWords = words.filter((t) => !isHonorific(t.roman));
  const core = nameWords.length > 0 ? nameWords : words;
  return {
    coreKey: core.map((t) => phoneticKey(t.roman)).join(""),
    fullKey: words.map((t) => phoneticKey(t.roman)).join(""),
    coreWords: core.length,
  };
}

export function buildIndex(contacts: Contact[]): ContactIndex {
  const forms: StoredForm[] = [];
  for (const contact of contacts) {
    const seen = new Set<string>();
    for (const source of [contact.name, ...(contact.aliases ?? [])]) {
      const words = tokenize(source);
      // A contact saved as just "Bhaiya" must still match "Bhaiya".
      const savedAsTitleOnly = words.every((t) => isHonorific(t.roman));
      for (let start = 0; start < words.length; start++) {
        for (let end = start + 1; end <= Math.min(words.length, start + MAX_SPAN_WORDS); end++) {
          const part = words.slice(start, end);
          // Otherwise a lone "Ji" would match every "ji" anyone says.
          if (!savedAsTitleOnly && part.every((t) => isHonorific(t.roman))) continue;
          const keys = keysFor(part);
          if (keys.coreKey.length < MIN_KEY_LENGTH || seen.has(keys.fullKey)) continue;
          seen.add(keys.fullKey);
          forms.push({ contact, display: part.map((t) => t.text).join(" "), ...keys });
        }
      }
    }
  }
  return { forms };
}

export function findCandidates(transcript: string, index: ContactIndex): Candidate[] {
  const spans = nameSpans(tokenize(transcript))
    .map((span) => ({ span, ...keysFor(span.tokens) }))
    .filter((s) => s.coreKey.length >= MIN_KEY_LENGTH);

  const bestPerContact = new Map<string, Candidate>();
  for (const s of spans) {
    for (const form of index.forms) {
      const sound = Math.max(
        nameSimilarity(s.coreKey, form.coreKey, MIN_SIMILARITY),
        nameSimilarity(s.fullKey, form.fullKey, MIN_SIMILARITY),
      );
      const shortForm = prefixSimilarity(s.coreKey, form.coreKey, MIN_SIMILARITY);
      const similarity = Math.max(sound, shortForm);
      if (similarity < MIN_SIMILARITY) continue;

      const score = similarity * (1 + LONGER_MATCH_BONUS * (form.coreWords - 1));
      const current = bestPerContact.get(form.contact.id);
      const better =
        current === undefined ||
        score > current.score ||
        (score === current.score && s.span.tokens.length > current.span.tokens.length);
      if (better) {
        bestPerContact.set(form.contact.id, {
          contact: form.contact,
          score,
          similarity,
          span: s.span,
          alias: form.display,
          how: sound >= shortForm ? "sound" : "short-form",
        });
      }
    }
  }

  return [...bestPerContact.values()].sort((a, b) => b.score - a.score).slice(0, MAX_CANDIDATES);
}
