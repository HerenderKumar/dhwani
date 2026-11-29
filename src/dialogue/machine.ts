/**
 * The conversation, as a pure function: step(state, event) → next state.
 *
 *   Home → Confirm | Choose | CheckName | Pick | AskAmount | AskAction
 *   Confirm → (tap) Handoff → Done      for payments; the UPI app approves
 *   Confirm → ("haan") Done              for calls and messages
 *
 * No DOM, no timers: the UI sends events (transcripts, taps, timer ends)
 * and renders `state.screen` and `state.reply`.
 */

import { actionFromReply, chooseOption, classifyReply, parseCommand, type Action, type Lang, type ParsedCommand } from "../command/parse";
import { pickAmount } from "../command/numbers";
import { splitWords } from "../command/parse";
import { decide, type Decision } from "../names/decide";
import { buildIndex, findCandidates, type Candidate, type ContactIndex } from "../names/matcher";
import { isDemoPhone, type AppContact } from "./contacts";
import { reply, withPrefix, type Reply } from "./replies";

/** Over this, a payment needs a second confirmation (R9). */
export const BIG_AMOUNT = 2000;
/** Over this, a payment is blocked (R10). */
export const MAX_AMOUNT = 100000;

export interface Draft {
  action?: Action;
  amount?: number;
  messageText?: string;
  contact?: AppContact;
  /** The words Wispr typed for the name. */
  heard?: string;
  tomorrow?: boolean;
  twoCommands?: boolean;
}

export type Screen =
  | { kind: "home" }
  | { kind: "confirm"; draft: Draft; big?: boolean }
  | { kind: "choose"; draft: Draft; options: AppContact[] }
  | { kind: "checkName"; draft: Draft; option: AppContact; others: AppContact[] }
  | { kind: "pick"; draft: Draft; suggestions: AppContact[] }
  | { kind: "askAmount"; draft: Draft }
  | { kind: "askAction"; draft: Draft }
  | { kind: "handoff"; draft: Draft; real?: boolean }
  | { kind: "done"; draft: Draft; ref: string; real?: boolean; reported?: boolean }
  // Real mode only:
  | { kind: "launch"; draft: Draft } // a spoken yes to a call/message: opening another app needs a tap
  | { kind: "needDetail"; draft: Draft; field: "upiId" | "phone" } // no UPI ID, or no real phone number
  | { kind: "paidCheck"; draft: Draft } // back from the UPI app: did it go through?
  | { kind: "upiRetry"; draft: Draft; reason: "notOpened" | "notPaid" };

export interface Trace {
  transcript: string;
  parsed?: ParsedCommand;
  candidates: Candidate[];
  decision?: Decision["status"];
}

export interface State {
  screen: Screen;
  lang: Lang;
  /** Unclear inputs in a row. */
  failures: number;
  /** Contacts the user said "nahi" to in this conversation. */
  rejected: string[];
  reply?: Reply;
  /** Increases on every reply, so the UI speaks repeats too. */
  replyCount: number;
  /** A spoken "haan" on a payment: the UI pulses the green button. */
  pulse?: boolean;
  trace?: Trace;
}

export type Event =
  | { type: "transcript"; text: string }
  | { type: "confirmTap" }
  | { type: "yesTap" }
  | { type: "someoneElse" }
  | { type: "cancel" }
  | { type: "pickContact"; id: string }
  | { type: "chooseAction"; action: Action }
  | { type: "setAmount"; amount: number }
  | { type: "handoffDone"; ref: string }
  | { type: "finish" }
  // Real mode only:
  | { type: "launched" }
  | { type: "returnedFromUpi" }
  | { type: "upiDidNotOpen" }
  | { type: "retryUpi" }
  | { type: "paidAnswer"; paid: boolean };

export interface Env {
  contacts: AppContact[];
  index: ContactIndex;
  /** Real mode: real UPI app, real calls and WhatsApp. Demo mode mocks them. */
  real: boolean;
  /** Real mode: the most one payment may be while testing. */
  testCap: number;
}

export function makeEnv(contacts: AppContact[], options: { real?: boolean; testCap?: number } = {}): Env {
  return { contacts, index: buildIndex(contacts), real: options.real ?? false, testCap: options.testCap ?? 10 };
}

export function initialState(): State {
  return { screen: { kind: "home" }, lang: "hinglish", failures: 0, rejected: [], replyCount: 0 };
}

function say(state: State, r: Reply, screen: Screen = state.screen, extra: Partial<State> = {}): State {
  return { ...state, ...extra, screen, reply: r, replyCount: state.replyCount + 1, pulse: false };
}

function home(state: State, r?: Reply): State {
  const base: State = { ...state, screen: { kind: "home" }, failures: 0, rejected: [], pulse: false };
  return r ? say(base, r, base.screen) : { ...base, reply: undefined };
}

function contactsOf(env: Env, cands: Candidate[]): AppContact[] {
  return cands.map((c) => env.contacts.find((x) => x.id === c.contact.id) ?? (c.contact as AppContact));
}

/** Up to 3 contacts that sound closest to `heard`, minus rejected ones. */
function suggestions(env: Env, heard: string, rejected: string[], first: AppContact[] = []): AppContact[] {
  const near = heard ? contactsOf(env, findCandidates(heard, env.index)) : [];
  const out: AppContact[] = [];
  for (const c of [...first, ...near]) {
    if (!rejected.includes(c.id) && !out.some((o) => o.id === c.id)) out.push(c);
  }
  return out.slice(0, 3);
}

/** The read-back for a complete draft (R1, R3, R4, R15, with R14 in front). */
function readBack(draft: Draft, lang: Lang): Reply {
  const name = draft.contact!.name;
  let r: Reply;
  if (draft.action === "pay") r = reply(draft.tomorrow ? "R15" : "R1", lang, { name, amount: draft.amount });
  else if (draft.action === "call") r = reply("R3", lang, { name });
  else r = reply("R4", lang, { name, text: draft.messageText });
  return draft.twoCommands ? withPrefix("R14", lang, r) : r;
}

/** Once the contact is known: ask for what's missing, or read back. */
function withContact(state: State, env: Env, draft: Draft, contact: AppContact): State {
  const d: Draft = { ...draft, contact };
  const lang = state.lang;
  const extra = { failures: 0 };
  if (!d.action) return say(state, reply("R11", lang, { name: contact.name }), { kind: "askAction", draft: d }, extra);
  if (d.action === "pay") {
    if (d.amount === undefined) return say(state, reply("R8", lang, { name: contact.name }), { kind: "askAmount", draft: d }, extra);
    if (d.amount > MAX_AMOUNT) return home(state, reply("R10", lang));
    if (env.real) {
      if (!contact.upiId) return say(state, reply("R27", lang, { name: contact.name }), { kind: "needDetail", draft: d, field: "upiId" }, extra);
      if (d.amount > env.testCap) return home(state, reply("R28", lang, { amount: env.testCap }));
    }
  }
  if (env.real && d.action !== "pay" && isDemoPhone(contact.phone)) {
    return say(state, reply("R33", lang, { name: contact.name }), { kind: "needDetail", draft: d, field: "phone" }, extra);
  }
  return say(state, readBack(d, lang), { kind: "confirm", draft: d }, extra);
}

function unclear(state: State, env: Env, again: Reply): State {
  const failures = state.failures + 1;
  if (failures >= 2 && state.screen.kind === "home") {
    // R13: show the action buttons and every contact.
    return say(state, reply("R13", state.lang), { kind: "pick", draft: {}, suggestions: [] }, { failures });
  }
  return say(state, again, state.screen, { failures });
}

/** A whole new command from Home (or said over an open sheet). */
function command(state: State, env: Env, text: string): State {
  const parsed = parseCommand(text);
  const candidates = parsed.nameText ? findCandidates(parsed.nameText, env.index) : [];
  const decision = decide(candidates);
  const lang = parsed.hasContent ? parsed.lang : state.lang;
  const s: State = {
    ...state,
    lang,
    rejected: [],
    trace: { transcript: text, parsed, candidates, decision: decision.status },
  };
  if (!parsed.hasContent) return unclear(s, env, reply("R12", lang));

  const draft: Draft = {
    action: parsed.action,
    amount: parsed.amount,
    messageText: parsed.messageText,
    tomorrow: parsed.tomorrow,
    twoCommands: parsed.twoCommands,
    heard: parsed.heard,
  };

  switch (decision.status) {
    case "match":
      return withContact(s, env, { ...draft, heard: decision.candidate.span.text }, contactsOf(env, [decision.candidate])[0]!);
    case "ask-which": {
      const options = contactsOf(env, decision.options);
      const heard = decision.options[0]!.span.text;
      return say(s, reply("R5", lang, { heard, options: options.map((o) => o.name) }), { kind: "choose", draft: { ...draft, heard }, options }, { failures: 0 });
    }
    case "did-you-mean": {
      const [option, ...others] = contactsOf(env, decision.options);
      return say(s, reply("R6", lang, { name: option!.name }), { kind: "checkName", draft, option: option!, others }, { failures: 0 });
    }
    case "no-match":
      if (parsed.action || parsed.heard) {
        return say(s, reply("R7", lang, { heard: parsed.heard }), { kind: "pick", draft, suggestions: suggestions(env, parsed.heard, []) }, { failures: 0 });
      }
      return unclear(s, env, reply("R12", lang));
  }
}

/** True if the text is a full command of its own: an action and a contact. */
function isNewCommand(env: Env, text: string): boolean {
  const parsed = parseCommand(text);
  if (!parsed.action || !parsed.nameText) return false;
  return decide(findCandidates(parsed.nameText, env.index)).status !== "no-match";
}

/** "nahi, teen sau" / "nahi, Priya ko": change the amount or the contact. */
function amend(state: State, env: Env, draft: Draft, text: string): State | undefined {
  if (!text) return undefined;
  const romans = splitWords(text).map((w) => w.roman);
  const amount = draft.action === "pay" ? pickAmount(romans)?.value : undefined;
  const parsed = parseCommand(text);
  const decision = parsed.heard ? decide(findCandidates(parsed.nameText, env.index)) : undefined;
  let d = { ...draft };
  let changed = false;
  if (amount !== undefined) {
    d.amount = amount;
    changed = true;
  }
  if (decision?.status === "match") {
    const c = contactsOf(env, [decision.candidate])[0]!;
    if (!state.rejected.includes(c.id)) {
      d = { ...d, contact: c, heard: decision.candidate.span.text };
      changed = true;
    }
  }
  return changed ? withContact(state, env, d, d.contact!) : undefined;
}

function rejectContact(state: State, env: Env, draft: Draft): State {
  const rejected = draft.contact ? [...state.rejected, draft.contact.id] : state.rejected;
  const s = { ...state, rejected };
  return say(s, reply("R18", s.lang), { kind: "pick", draft: { ...draft, contact: undefined }, suggestions: suggestions(env, draft.heard ?? "", rejected) }, { failures: 0 });
}

function onTranscript(state: State, env: Env, text: string): State {
  const screen = state.screen;
  if (screen.kind === "home") return command(state, env, text);
  if (screen.kind === "handoff" || screen.kind === "done") return state;

  const answer = classifyReply(text);
  if (answer.kind === "cancel") return home(state, reply("R17", state.lang));
  const lang = state.lang;

  switch (screen.kind) {
    case "confirm": {
      if (answer.kind === "yes") {
        if (screen.draft.action === "pay") return { ...say(state, reply("R2", lang)), pulse: true };
        if (env.real) {
          // Browsers open the phone or WhatsApp only from a tap.
          return say(state, reply(screen.draft.action === "call" ? "R23" : "R24", lang, { name: screen.draft.contact!.name }), {
            kind: "launch",
            draft: screen.draft,
          });
        }
        return say(state, reply(screen.draft.action === "call" ? "R20" : "R21", lang, { name: screen.draft.contact!.name }), {
          kind: "done",
          draft: screen.draft,
          ref: "",
        });
      }
      if (answer.kind === "no") return amend(state, env, screen.draft, answer.rest) ?? rejectContact(state, env, screen.draft);
      if (isNewCommand(env, text)) return command(state, env, text);
      return amend(state, env, screen.draft, text) ?? unclear(state, env, reply("R16", lang));
    }
    case "choose": {
      const i = chooseOption(text, screen.options.map((o) => o.name));
      if (i !== undefined) return withContact(state, env, screen.draft, screen.options[i]!);
      if (answer.kind === "no") return say(state, reply("R18", lang), { kind: "pick", draft: screen.draft, suggestions: screen.options });
      if (isNewCommand(env, text)) return command(state, env, text);
      return unclear(state, env, reply("R5", lang, { heard: screen.draft.heard, options: screen.options.map((o) => o.name) }));
    }
    case "checkName": {
      if (answer.kind === "yes") return withContact(state, env, screen.draft, screen.option);
      if (answer.kind === "no") {
        const rejected = [...state.rejected, screen.option.id];
        return say({ ...state, rejected }, reply("R18", lang), {
          kind: "pick",
          draft: screen.draft,
          suggestions: suggestions(env, screen.draft.heard ?? "", rejected, screen.others),
        });
      }
      if (isNewCommand(env, text)) return command(state, env, text);
      return unclear(state, env, reply("R16", lang));
    }
    case "pick": {
      if (isNewCommand(env, text)) return command(state, env, text);
      const parsed = parseCommand(text);
      const cands = findCandidates(parsed.nameText || text, env.index).filter((c) => !state.rejected.includes(c.contact.id));
      const decision = decide(cands);
      if (decision.status === "match") return withContact(state, env, { ...screen.draft, heard: decision.candidate.span.text }, contactsOf(env, [decision.candidate])[0]!);
      if (decision.status === "ask-which") {
        const options = contactsOf(env, decision.options);
        const heard = decision.options[0]!.span.text;
        return say(state, reply("R5", lang, { heard, options: options.map((o) => o.name) }), { kind: "choose", draft: { ...screen.draft, heard }, options });
      }
      const heard = parsed.heard || text;
      return say(state, reply("R7", lang, { heard }), { ...screen, suggestions: suggestions(env, heard, state.rejected) }, { failures: state.failures + 1 });
    }
    case "askAmount": {
      const amount = pickAmount(splitWords(text).map((w) => w.roman))?.value;
      if (amount !== undefined) return withContact(state, env, { ...screen.draft, amount }, screen.draft.contact!);
      if (isNewCommand(env, text)) return command(state, env, text);
      return unclear(state, env, reply("R8", lang, { name: screen.draft.contact!.name }));
    }
    case "askAction": {
      const action = actionFromReply(text);
      if (action) {
        const amount = action === "pay" ? pickAmount(splitWords(text).map((w) => w.roman))?.value : undefined;
        return withContact(state, env, { ...screen.draft, action, amount: amount ?? screen.draft.amount }, screen.draft.contact!);
      }
      if (isNewCommand(env, text)) return command(state, env, text);
      return unclear(state, env, reply("R11", lang, { name: screen.draft.contact!.name }));
    }
    case "paidCheck":
      if (answer.kind === "yes") return reportedPaid(state, screen.draft);
      if (answer.kind === "no") return say(state, reply("R32", lang), { kind: "upiRetry", draft: screen.draft, reason: "notPaid" });
      return unclear(state, env, reply("R29", lang));
    case "launch":
    case "upiRetry":
      if (answer.kind === "no") return home(state, reply("R17", lang));
      return state; // these need a tap
    case "needDetail":
      if (isNewCommand(env, text)) return command(state, env, text);
      return state;
  }
}

function reportedPaid(state: State, draft: Draft): State {
  return say(state, reply("R30", state.lang, { name: draft.contact!.name, amount: draft.amount }), {
    kind: "done",
    draft,
    ref: "",
    real: true,
    reported: true,
  });
}

/** Real mode: a call or WhatsApp was opened by the user's tap. */
function launched(state: State, draft: Draft): State {
  return say(state, reply(draft.action === "call" ? "R20" : "R25", state.lang, { name: draft.contact!.name }), {
    kind: "done",
    draft,
    ref: "",
    real: true,
  });
}

export function step(state: State, event: Event, env: Env): State {
  const screen = state.screen;
  switch (event.type) {
    case "transcript":
      return onTranscript(state, env, event.text);

    case "cancel":
      return screen.kind === "home" ? state : home(state, reply("R17", state.lang));

    case "confirmTap": {
      if (screen.kind !== "confirm") return state;
      const d = screen.draft;
      if (d.action !== "pay") {
        if (env.real) return launched(state, d); // the UI opened tel: or WhatsApp in the same tap
        return say(state, reply(d.action === "call" ? "R20" : "R21", state.lang, { name: d.contact!.name }), { kind: "done", draft: d, ref: "" });
      }
      if (d.amount! > BIG_AMOUNT && !screen.big) return say(state, reply("R9", state.lang, { amount: d.amount }), { kind: "confirm", draft: d, big: true });
      // Real mode: the UI opened the UPI link in the same tap.
      return say(state, reply("R22", state.lang), { kind: "handoff", draft: d, real: env.real });
    }

    case "handoffDone": {
      if (screen.kind !== "handoff" || screen.real) return state;
      const d = screen.draft;
      return say(state, reply("R19", state.lang, { name: d.contact!.name, amount: d.amount }), { kind: "done", draft: d, ref: event.ref });
    }

    case "finish":
      return screen.kind === "done" ? home(state) : state;

    case "yesTap":
      return screen.kind === "checkName" ? withContact(state, env, screen.draft, screen.option) : state;

    case "someoneElse": {
      if (screen.kind === "checkName") {
        const rejected = [...state.rejected, screen.option.id];
        return say({ ...state, rejected }, reply("R18", state.lang), {
          kind: "pick",
          draft: screen.draft,
          suggestions: suggestions(env, screen.draft.heard ?? "", rejected, screen.others),
        });
      }
      if (screen.kind === "choose") return say(state, reply("R18", state.lang), { kind: "pick", draft: screen.draft, suggestions: screen.options });
      if (screen.kind === "confirm") return rejectContact(state, env, screen.draft);
      return state;
    }

    case "pickContact": {
      const c = env.contacts.find((x) => x.id === event.id);
      if (!c) return state;
      if (screen.kind === "pick" || screen.kind === "choose" || screen.kind === "checkName") return withContact(state, env, screen.draft, c);
      return state;
    }

    case "chooseAction": {
      if (screen.kind === "askAction") return withContact(state, env, { ...screen.draft, action: event.action }, screen.draft.contact!);
      if (screen.kind === "pick") return { ...state, screen: { ...screen, draft: { ...screen.draft, action: event.action } } };
      return state;
    }

    case "launched":
      return screen.kind === "launch" ? launched(state, screen.draft) : state;

    case "returnedFromUpi":
      return screen.kind === "handoff" && screen.real ? say(state, reply("R29", state.lang), { kind: "paidCheck", draft: screen.draft }) : state;

    case "upiDidNotOpen":
      return screen.kind === "handoff" && screen.real
        ? say(state, reply("R31", state.lang), { kind: "upiRetry", draft: screen.draft, reason: "notOpened" })
        : state;

    case "retryUpi":
      return screen.kind === "upiRetry" ? say(state, reply("R22", state.lang), { kind: "handoff", draft: screen.draft, real: true }) : state;

    case "paidAnswer":
      if (screen.kind !== "paidCheck") return state;
      return event.paid
        ? reportedPaid(state, screen.draft)
        : say(state, reply("R32", state.lang), { kind: "upiRetry", draft: screen.draft, reason: "notPaid" });

    case "setAmount":
      return screen.kind === "askAmount" ? withContact(state, env, { ...screen.draft, amount: event.amount }, screen.draft.contact!) : state;
  }
}
