/**
 * Browser bits: speaking replies aloud and saving contacts and recent
 * actions on this device (localStorage; nothing leaves the phone).
 */

import type { Lang } from "../command/parse";
import { DEMO_CONTACTS, type AppContact } from "../dialogue/contacts";

let voices: SpeechSynthesisVoice[] = [];
const synth = typeof window !== "undefined" ? window.speechSynthesis : undefined;
if (synth) {
  const load = () => (voices = synth.getVoices());
  load();
  synth.addEventListener?.("voiceschanged", load);
}

function pickVoice(lang: Lang): SpeechSynthesisVoice | undefined {
  const wanted = lang === "hinglish" ? ["hi-IN", "en-IN"] : ["en-IN", "en-GB", "en-US"];
  for (const tag of wanted) {
    const v = voices.find((x) => x.lang.replace("_", "-").toLowerCase() === tag.toLowerCase());
    if (v) return v;
  }
  return undefined;
}

/** Speaks a reply. Hinglish uses a hi-IN voice if the device has one. */
export function speak(text: string, lang: Lang): void {
  if (!synth) return;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  const voice = pickVoice(lang);
  if (voice) u.voice = voice;
  u.lang = voice?.lang ?? (lang === "hinglish" ? "hi-IN" : "en-IN");
  u.rate = 0.95;
  synth.speak(u);
}

export function stopSpeaking(): void {
  synth?.cancel();
}

const CONTACTS_KEY = "dhwani.contacts.v1";
const RECENT_KEY = "dhwani.recent.v1";

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function loadContacts(): AppContact[] {
  return read(CONTACTS_KEY, DEMO_CONTACTS);
}

export function saveContacts(contacts: AppContact[]): void {
  localStorage.setItem(CONTACTS_KEY, JSON.stringify(contacts));
}

export interface RecentItem {
  text: string;
  at: number;
}

export function loadRecent(): RecentItem[] {
  return read<RecentItem[]>(RECENT_KEY, []);
}

export function saveRecent(items: RecentItem[]): void {
  localStorage.setItem(RECENT_KEY, JSON.stringify(items));
}

/** A fake UPI reference for the mock success screen. */
export function makeRef(): string {
  let digits = "";
  for (let i = 0; i < 10; i++) digits += Math.floor(Math.random() * 10);
  return `SN${digits}`;
}
