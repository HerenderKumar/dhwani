/**
 * Everything Dhwani says, in Hinglish and English (R1–R22 in the spec).
 * `card` is shown on screen; `speech` is read aloud, with amounts in words.
 */

import type { Lang } from "../command/parse";
import { englishWords, formatRupees, hindiWords } from "../command/numbers";

export interface Reply {
  id: string;
  card: string;
  speech: string;
}

export interface ReplyParams {
  name?: string;
  amount?: number;
  text?: string;
  heard?: string;
  options?: string[];
}

type Template = (p: ReplyParams, words: (n: number) => string) => { card: string; speech?: string };

const amt = (p: ReplyParams) => formatRupees(p.amount ?? 0);

function list(options: string[] = [], or: string): string {
  if (options.length <= 1) return options[0] ?? "";
  return `${options.slice(0, -1).join(", ")} ${or} ${options[options.length - 1]}`;
}

const HINGLISH: Record<string, Template> = {
  R1: (p, w) => ({ card: `${p.name} ko ${amt(p)} bhejun?`, speech: `${p.name} ko ${w(p.amount!)} rupaye bhejun?` }),
  R2: () => ({ card: "Bhejne ke liye hara button dabaiye." }),
  R3: (p) => ({ card: `${p.name} ko call karun?` }),
  R4: (p) => ({ card: p.text ? `${p.name} ko bhejun: “${p.text}”?` : `${p.name} ko message karun?` }),
  R5: (p) => ({ card: `Kaun sa ${p.heard}? ${list(p.options, "ya")}?` }),
  R6: (p) => ({ card: `Kya aapka matlab ${p.name} tha?` }),
  R7: (p) => ({
    card: p.heard
      ? `“${p.heard}” naam ka koi contact nahi mila. Naam dobara boliye ya list se chuniye.`
      : "Kisko? Naam boliye ya list se chuniye.",
  }),
  R8: (p) => ({ card: `${p.name} ko kitne rupaye bhejne hain?` }),
  R9: (p, w) => ({ card: `${amt(p)} bada amount hai. Pakka bhejna hai?`, speech: `${w(p.amount!)} rupaye bada amount hai. Pakka bhejna hai?` }),
  R10: () => ({ card: "Ek baar mein ₹1,00,000 se zyada nahi bhej sakte.", speech: "Ek baar mein ek lakh rupaye se zyada nahi bhej sakte." }),
  R11: (p) => ({ card: `${p.name} ko call karun, message karun, ya paise bhejun?` }),
  R12: () => ({ card: "Samajh nahi aaya. Ek baar phir boliye." }),
  R13: () => ({ card: "Neeche se bhi chun sakte hain." }),
  R14: () => ({ card: "Ek baar mein ek kaam. Pehla:" }),
  R15: (p, w) => ({
    card: `Kal ke liye abhi set nahi hota. ${p.name} ko ${amt(p)} abhi bhejun?`,
    speech: `Kal ke liye abhi set nahi hota. ${p.name} ko ${w(p.amount!)} rupaye abhi bhejun?`,
  }),
  R16: () => ({ card: "Haan ya nahi?" }),
  R17: () => ({ card: "Theek hai, cancel kar diya." }),
  R18: () => ({ card: "Toh kaun? Naam dobara boliye ya neeche se chuniye." }),
  R19: (p, w) => ({ card: `${p.name} ko ${amt(p)} bhej diye.`, speech: `${p.name} ko ${w(p.amount!)} rupaye bhej diye.` }),
  R20: (p) => ({ card: `${p.name} ko call lag raha hai.` }),
  R21: (p) => ({ card: `${p.name} ko message bhej diya.` }),
  R22: () => ({ card: "UPI app khul raha hai. PIN ya fingerprint se pakka kijiye." }),
  // Real mode (phone, real UPI app)
  R23: (p) => ({ card: `${p.name} ko call karne ke liye button dabaiye.` }),
  R24: () => ({ card: "WhatsApp kholne ke liye button dabaiye." }),
  R25: () => ({ card: "WhatsApp khul gaya. Bhejne ke liye Send dabaiye." }),
  R27: (p) => ({ card: `${p.name} ki UPI ID save nahi hai. Pehle Contacts mein UPI ID jodiye.` }),
  R28: (p, w) => ({ card: `Testing ke dauraan ek baar mein ${amt(p)} se zyada nahi bhej sakte.`, speech: `Testing ke dauraan ek baar mein ${w(p.amount!)} rupaye se zyada nahi bhej sakte.` }),
  R29: () => ({ card: "UPI app mein payment ho gaya?" }),
  R30: (p, w) => ({
    card: `Aapke UPI app ke hisaab se ${p.name} ko ${amt(p)} bhej diye. History UPI app mein dekhein.`,
    speech: `Aapke UPI app ke hisaab se ${p.name} ko ${w(p.amount!)} rupaye bhej diye.`,
  }),
  R31: () => ({ card: "UPI app nahi khula. Dobara try kijiye, ya UPI ID copy kijiye." }),
  R32: () => ({ card: "Payment nahi hua? Dobara try kijiye, ya UPI ID copy karke apne UPI app se bhejiye. History bhi check kar lijiye." }),
  R33: (p) => ({ card: `${p.name} ka asli phone number save nahi hai. Pehle Contacts mein number jodiye.` }),
};

const ENGLISH: Record<string, Template> = {
  R1: (p, w) => ({ card: `Send ${amt(p)} to ${p.name}?`, speech: `Send ${w(p.amount!)} rupees to ${p.name}?` }),
  R2: () => ({ card: "Tap the green button to send." }),
  R3: (p) => ({ card: `Call ${p.name}?` }),
  R4: (p) => ({ card: p.text ? `Send ${p.name}: “${p.text}”?` : `Message ${p.name}?` }),
  R5: (p) => ({ card: `Which ${p.heard}? ${list(p.options, "or")}?` }),
  R6: (p) => ({ card: `Did you mean ${p.name}?` }),
  R7: (p) => ({
    card: p.heard ? `I couldn't find “${p.heard}”. Say the name again or pick from the list.` : "Who? Say a name or pick from the list.",
  }),
  R8: (p) => ({ card: `How much should I send to ${p.name}?` }),
  R9: (p, w) => ({ card: `${amt(p)} is a large amount. Are you sure?`, speech: `${w(p.amount!)} rupees is a large amount. Are you sure?` }),
  R10: () => ({ card: "You can send up to ₹1,00,000 at a time.", speech: "You can send up to one lakh rupees at a time." }),
  R11: (p) => ({ card: `Call, message or send money to ${p.name}?` }),
  R12: () => ({ card: "Sorry, I didn't catch that. Please say it again." }),
  R13: () => ({ card: "You can also choose below." }),
  R14: () => ({ card: "One thing at a time. First:" }),
  R15: (p, w) => ({
    card: `I can't schedule payments yet. Send ${amt(p)} to ${p.name} now?`,
    speech: `I can't schedule payments yet. Send ${w(p.amount!)} rupees to ${p.name} now?`,
  }),
  R16: () => ({ card: "Yes or no?" }),
  R17: () => ({ card: "OK, cancelled." }),
  R18: () => ({ card: "Who, then? Say the name again or pick below." }),
  R19: (p, w) => ({ card: `Sent ${amt(p)} to ${p.name}.`, speech: `Sent ${w(p.amount!)} rupees to ${p.name}.` }),
  R20: (p) => ({ card: `Calling ${p.name}.` }),
  R21: (p) => ({ card: `Message sent to ${p.name}.` }),
  R22: () => ({ card: "Opening your UPI app. Approve with your PIN or fingerprint." }),
  R23: (p) => ({ card: `Tap the button to call ${p.name}.` }),
  R24: () => ({ card: "Tap the button to open WhatsApp." }),
  R25: () => ({ card: "WhatsApp is open. Tap Send to send it." }),
  R27: (p) => ({ card: `${p.name} has no UPI ID saved. Add one in Contacts first.` }),
  R28: (p, w) => ({ card: `While testing, the limit is ${amt(p)} per payment.`, speech: `While testing, the limit is ${w(p.amount!)} rupees per payment.` }),
  R29: () => ({ card: "Did the payment go through in your UPI app?" }),
  R30: (p, w) => ({
    card: `Your UPI app says ${amt(p)} was sent to ${p.name}. You can check its history there.`,
    speech: `Your UPI app says ${w(p.amount!)} rupees was sent to ${p.name}.`,
  }),
  R31: () => ({ card: "Your UPI app didn't open. Try again, or copy the UPI ID." }),
  R32: () => ({ card: "Didn't go through? Try again, or copy the UPI ID and pay in your UPI app. Check its history too." }),
  R33: (p) => ({ card: `${p.name} has no real phone number saved. Add one in Contacts first.` }),
};

export function reply(id: string, lang: Lang, params: ReplyParams = {}): Reply {
  const table = lang === "english" ? ENGLISH : HINGLISH;
  const words = lang === "english" ? englishWords : hindiWords;
  const t = table[id];
  if (!t) throw new Error(`Unknown reply ${id}`);
  const { card, speech } = t(params, words);
  return { id, card, speech: speech ?? card };
}

/** "One thing at a time. First:" in front of another reply (R14 + R3). */
export function withPrefix(prefixId: string, lang: Lang, r: Reply): Reply {
  const p = reply(prefixId, lang);
  return { id: `${prefixId}+${r.id}`, card: `${p.card} ${r.card}`, speech: `${p.speech} ${r.speech}` };
}
