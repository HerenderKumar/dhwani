/**
 * Name matching for Hinglish voice commands.
 *
 *   const index = buildIndex(contacts);              // once per contact list
 *   const candidates = findCandidates(text, index);  // per Wispr transcript
 *   const decision = decide(candidates);              // match / ask-which / did-you-mean / no-match
 */

export { buildIndex, findCandidates, type Candidate, type Contact, type ContactIndex } from "./matcher";
export { decide, MAYBE, SURE, TIE_MARGIN, type Decision } from "./decide";
export { phoneticKey } from "./phonetic";
export { devanagariToRoman } from "./devanagari";
