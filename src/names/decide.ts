/**
 * Turns ranked candidates into what the app should do next.
 *
 *   match         one contact is clearly meant → show the confirm card
 *   ask-which     several contacts fit equally → "Rahul Verma or Rahul Office?"
 *   did-you-mean  something is close, but not sure enough to act on
 *   no-match      nothing sounds close
 *
 * Payments still need a confirmation tap even on "match"; that is the
 * app's job, not this function's.
 */

import type { Candidate } from "./matcher";

export type Decision =
  | { status: "match"; candidate: Candidate }
  | { status: "ask-which"; options: Candidate[] }
  | { status: "did-you-mean"; options: Candidate[] }
  | { status: "no-match" };

/** At or above this, the sound match is strong enough to act on. */
export const SURE = 0.85;
/** At or above this, the contact is worth suggesting. */
export const MAYBE = 0.65;
/** Rivals scoring within this of the top candidate make it a tie. */
export const TIE_MARGIN = 0.08;

export function decide(candidates: Candidate[]): Decision {
  const [top, ...rest] = candidates;
  if (top === undefined || top.similarity < MAYBE) return { status: "no-match" };

  if (top.similarity >= SURE) {
    const rivals = rest.filter((c) => c.score >= top.score - TIE_MARGIN);
    return rivals.length === 0
      ? { status: "match", candidate: top }
      : { status: "ask-which", options: [top, ...rivals] };
  }

  return { status: "did-you-mean", options: candidates.filter((c) => c.similarity >= MAYBE) };
}
