/**
 * Turns a Wispr transcript into a command: the action, the amount, the
 * message text, and the words that should name a contact.
 *
 *   parseCommand("Shreya ko message karo ki main late aaunga")
 *   → { action: "message", messageText: "main late aaunga", nameText: "Shreya ko karo", … }
 *
 * Finding the contact itself is `findCandidates` in src/names.
 */

import { tokenize } from "../names/transcript";
import { COMMAND_WORDS, HONORIFICS, MESSAGE_START, MESSAGE_VERBS } from "../names/words";
import { phoneticKey } from "../names/phonetic";
import { nameSimilarity } from "../names/similarity";
import { numberValue, pickAmount } from "./numbers";

export type Action = "pay" | "call" | "message";
export type Lang = "hinglish" | "english";

export interface Word {
  /** As Wispr typed it. */
  text: string;
  /** Lowercase Roman form. */
  roman: string;
  /** Character offsets in the cleaned transcript. */
  start: number;
  end: number;
}

export interface ParsedCommand {
  raw: string;
  words: Word[];
  lang: Lang;
  action?: Action;
  amount?: number;
  messageText?: string;
  /** The words to search for a contact, as Wispr typed them. */
  nameText: string;
  /** Words in nameText that could be a name (for "'Bablu' naam ka koi contact nahi mila"). */
  heard: string;
  /** A payment with "kal" (tomorrow), which the prototype can't schedule. */
  tomorrow: boolean;
  /** Two different actions in one sentence; only the first is kept. */
  twoCommands: boolean;
  /** False when the transcript is empty or only fillers. */
  hasContent: boolean;
}

const words = (s: string) => new Set(s.trim().split(/\s+/));

export const FILLERS = words(`umm um uhh uh hmm hm arre are yaar please plz pls acha accha achha matlab basically`);
/** Said at the start of a command out of habit: "haan Sharma ji ko…" */
const LEADING_YES = words(`haan haa han ha ok okay`);

const PAY_WORDS = words(`bhejo bhej bhejdo bhejde bhejiye bhejiyega bhejna bhejdena bhijwa bhijwao dedo dijiye send pay transfer`);
const CALL_WORDS = words(`call kol phone fone dial ring lagao lagado milao milado`);
/** Words that follow an action word and belong to it: "call karo", "bhej do". */
const ACTION_HELPERS = words(`karo kar kardo karde kariye kijiye do de dena dijiye na please aur and`);
const CORRECTIONS = words(`nahi nahin nahiin nhi no sorry`);
/** Words that mark Hinglish, so the reply comes back in Hinglish. */
const HINDI_MARKERS = words(`
  ko ke ki kii ka se ne karo kar kardo bhejo bhej bhejdo lagao milao bolo batao likho
  haan nahi nahin kal sau hazaar hazar lakh rupaye paise aur hai mein main ek teen paanch dedh dhai
  kitne abhi pehla doosra theek wala wale wali dena dijiye
`);

const DEVANAGARI = /[ऀ-ॿ]/;

/** Removes commas inside numbers so "1,500" stays one word. */
function clean(raw: string): string {
  return raw.replace(/(\d),(?=\d)/g, "$1").trim();
}

export function splitWords(raw: string): Word[] {
  const text = clean(raw);
  const tokens = tokenize(text);
  const spans = [...text.matchAll(/[\p{L}\p{M}\p{N}]+/gu)];
  return tokens.map((t, i) => {
    const m = spans[i]!;
    return { text: t.text, roman: t.roman, start: m.index!, end: m.index! + m[0].length };
  });
}

function actionOf(roman: string): Action | undefined {
  if (MESSAGE_VERBS.has(roman)) return "message";
  if (CALL_WORDS.has(roman)) return "call";
  if (PAY_WORDS.has(roman)) return "pay";
  return undefined;
}

/** "de do" is a pay phrase; "de" alone is not. */
function isPayPhrase(ws: Word[], i: number): boolean {
  return ws[i]!.roman === "de" && ["do", "dena", "dijiye", "dijie"].includes(ws[i + 1]?.roman ?? "");
}

/** Could this word be part of a name? */
export function isNameWord(roman: string): boolean {
  return (
    !COMMAND_WORDS.has(roman) &&
    !FILLERS.has(roman) &&
    !HONORIFICS.has(roman) &&
    !CORRECTIONS.has(roman) &&
    actionOf(roman) === undefined &&
    roman !== "kal" &&
    !/\d/.test(roman) &&
    numberValue(roman) === undefined
  );
}

/** Drops fillers and words repeated while hesitating ("ji ko, ji ko"). */
function tidy(ws: Word[]): Word[] {
  const out: Word[] = [];
  for (const w of ws) {
    if (FILLERS.has(w.roman)) continue;
    if (out.length === 0 && LEADING_YES.has(w.roman)) continue;
    const n = out.length;
    if (n >= 1 && out[n - 1]!.roman === w.roman) continue;
    out.push(w);
  }
  // Repeated pairs: "sharma ji ko ji ko" → "sharma ji ko"
  for (let i = 3; i < out.length; i++) {
    if (out[i]!.roman === out[i - 2]!.roman && out[i - 1]!.roman === out[i - 3]!.roman) {
      out.splice(i - 1, 2);
      i--;
    }
  }
  return out;
}

export function detectLang(raw: string, ws: Word[]): Lang {
  if (DEVANAGARI.test(raw)) return "hinglish";
  return ws.some((w) => HINDI_MARKERS.has(w.roman)) ? "hinglish" : "english";
}

export function parseCommand(raw: string): ParsedCommand {
  const text = clean(raw);
  const all = splitWords(raw);
  const ws = tidy(all);
  const lang = detectLang(raw, all);

  // Message text: after "ki" / "that", once a message word has appeared.
  let messageText: string | undefined;
  let preEnd = ws.length;
  const verbAt = ws.findIndex((w) => MESSAGE_VERBS.has(w.roman));
  if (verbAt >= 0) {
    const kiAt = ws.findIndex((w, i) => i > verbAt && MESSAGE_START.has(w.roman));
    if (kiAt >= 0) {
      preEnd = kiAt;
      const first = ws[kiAt + 1];
      if (first) messageText = text.slice(first.start).trim();
    }
  }
  let pre = ws.slice(0, preEnd);

  // Two different actions with a new name in between: keep the first.
  let twoCommands = false;
  const actionsAt = pre
    .map((w, i) => ({ i, a: isPayPhrase(pre, i) ? ("pay" as Action) : actionOf(w.roman) }))
    .filter((x): x is { i: number; a: Action } => x.a !== undefined);
  if (actionsAt.length >= 2) {
    const first = actionsAt[0]!;
    const later = actionsAt.find((x) => x.a !== first.a && pre.slice(first.i + 1, x.i).some((w) => isNameWord(w.roman)));
    if (later) {
      let cut = first.i + 1;
      while (cut < pre.length && ACTION_HELPERS.has(pre[cut]!.roman)) cut++;
      pre = pre.slice(0, cut);
      twoCommands = true;
    }
  }

  // Self-correction: "Rahul ko, nahi nahi, Priya ko" → search after the last "nahi".
  let nameScope = pre;
  for (let i = pre.length - 1; i >= 0; i--) {
    if (!CORRECTIONS.has(pre[i]!.roman)) continue;
    const after = pre.slice(i + 1);
    if (after.some((w) => isNameWord(w.roman))) nameScope = after;
    break;
  }

  const romans = pre.map((w) => w.roman);
  const amountMatch = pickAmount(romans);
  const amount = amountMatch?.value;

  const has = (a: Action) => pre.some((w, i) => actionOf(w.roman) === a || (a === "pay" && isPayPhrase(pre, i)));
  const hasKal = romans.includes("kal");
  let action: Action | undefined;
  if (has("message") && amount === undefined) action = "message";
  else if (has("pay") || (amount !== undefined && !has("call") && !has("message"))) action = "pay";
  else if (has("call")) action = "call";
  else if (has("message")) action = "message";
  else if (hasKal && amount === undefined) action = "call"; // "Raju ko kal karo": Wispr heard "call" as "kal"

  // The words left for the name: drop the amount, action words and "kal".
  const amountWords = new Set<Word>(amountMatch ? pre.slice(amountMatch.start, amountMatch.end) : []);
  const nameWords = nameScope.filter(
    (w) => !amountWords.has(w) && actionOf(w.roman) === undefined && w.roman !== "kal" && !CORRECTIONS.has(w.roman),
  );
  const nameText = nameWords.map((w) => w.text).join(" ");
  const heard = nameWords.filter((w) => isNameWord(w.roman)).map((w) => w.text).join(" ");

  return {
    raw,
    words: all,
    lang,
    action,
    amount,
    messageText,
    nameText,
    heard,
    tomorrow: action === "pay" && hasKal,
    twoCommands,
    hasContent: ws.length > 0,
  };
}

export type ReplyKind = "yes" | "no" | "cancel" | "other";

const YES = words(`haan haa han ha ji jii jee yes yeah yep ok okay theek thik thiik sahi bilkul hanji`);
const NO = words(`nahi nahin nahiin nhi na naa no mat galat wrong`);
const CANCEL = words(`cancel kainsal ruko rehne chhodo choddo stop`);

/**
 * How a short answer to a question starts: "haan", "nahi, teen sau", "cancel".
 * `rest` is what follows the first word, for amendments like "nahi, Priya ko".
 */
export function classifyReply(raw: string): { kind: ReplyKind; rest: string } {
  const text = clean(raw);
  const ws = splitWords(raw).filter((w) => !FILLERS.has(w.roman));
  const first = ws[0];
  if (!first) return { kind: "other", rest: "" };
  const rest = ws[1] ? text.slice(ws[1].start).trim() : "";
  if (CANCEL.has(first.roman)) return { kind: "cancel", rest };
  if (NO.has(first.roman)) return { kind: "no", rest };
  if (YES.has(first.roman)) return { kind: "yes", rest };
  // "kar do", "bhej do" on their own mean yes.
  if (ws.length <= 2 && ["kar", "kardo", "bhej", "bhejdo"].includes(first.roman)) return { kind: "yes", rest: "" };
  return { kind: "other", rest: text };
}

const ORDINALS: Record<string, number> = {
  pehla: 0, pehle: 0, pahla: 0, pahlaa: 0, pehli: 0, first: 0, "1": 0, ek: 0,
  doosra: 1, dusra: 1, duusraa: 1, doosre: 1, doosri: 1, second: 1, "2": 1, do: 1,
  teesra: 2, tisra: 2, tiisraa: 2, teesri: 2, third: 2, "3": 2, teen: 2,
};

/** Which option a spoken answer picks: by position ("doosra") or by a word only one option has ("office wala"). */
export function chooseOption(raw: string, optionNames: string[]): number | undefined {
  const ws = splitWords(raw);
  for (const w of ws) {
    const n = ORDINALS[w.roman];
    if (n !== undefined && n < optionNames.length) return n;
  }
  // Compare by sound, so "varma" picks "Verma".
  const optionKeys = optionNames.map((name) => splitWords(name).map((w) => phoneticKey(w.roman)));
  for (const w of ws) {
    if (!isNameWord(w.roman)) continue;
    const key = phoneticKey(w.roman);
    const hits = optionKeys.flatMap((keys, i) => (keys.some((k) => nameSimilarity(key, k) >= 0.85) ? [i] : []));
    if (hits.length === 1) return hits[0];
  }
  return undefined;
}

/** The action named in a short answer: "call", "paise bhejo", "message". */
export function actionFromReply(raw: string): Action | undefined {
  const ws = splitWords(raw);
  for (const w of ws) {
    const a = actionOf(w.roman);
    if (a) return a;
    if (["paise", "paisa", "payment", "money", "rupaye"].includes(w.roman)) return "pay";
  }
  return undefined;
}
