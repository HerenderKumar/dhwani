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

// --- Settings ----------------------------------------------------------------

/**
 * Where Wispr types. Wispr's Android bubble attaches to the focused field,
 * so which one works has to be found on a real phone (plan, Phase 0):
 *   hidden   off-screen input (desktop default)
 *   underMic transparent input on the page, phone keyboard kept closed
 *   visible  a normal text field (iPhone, where Wispr is a keyboard)
 */
export type InputStyle = "hidden" | "underMic" | "visible";

export interface Settings {
  /** Real UPI app, real calls and WhatsApp. Off = demo with mocks. */
  real: boolean;
  inputStyle: InputStyle;
  /** Real mode: the most one payment may be while testing. */
  testCap: number;
}

const SETTINGS_KEY = "dhwani.settings.v1";

export function defaultSettings(): Settings {
  const touch = typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches;
  return { real: false, inputStyle: touch ? "underMic" : "hidden", testCap: 10 };
}

export function loadSettings(): Settings {
  return { ...defaultSettings(), ...read<Partial<Settings>>(SETTINGS_KEY, {}) };
}

export function saveSettings(s: Settings): void {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
}

// --- Opening other apps (must run inside a tap handler) ---------------------

/** upi:// and tel: replace the page's location; the UPI or phone app opens on top. */
export function openAppLink(url: string): void {
  window.location.href = url;
}

/** WhatsApp opens in a new tab or the WhatsApp app. */
export function openWebLink(url: string): void {
  window.open(url, "_blank", "noopener");
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

// --- Phone contacts (Chrome on Android only) --------------------------------

interface ContactsManager {
  select(props: string[], options: { multiple: boolean }): Promise<{ name?: string[]; tel?: string[] }[]>;
}

export function canImportContacts(): boolean {
  return typeof navigator !== "undefined" && "contacts" in navigator && "ContactsManager" in window;
}

/** Opens the phone's contact picker; returns only what the user picked. */
export async function importPhoneContacts(): Promise<AppContact[]> {
  const manager = (navigator as unknown as { contacts: ContactsManager }).contacts;
  const picked = await manager.select(["name", "tel"], { multiple: true });
  const stamp = Date.now();
  return picked
    .filter((c) => c.name?.[0])
    .map((c, i) => ({ id: `p${stamp}-${i}`, name: c.name![0]!.trim(), phone: c.tel?.[0]?.trim() }));
}

export function canScanQr(): boolean {
  return typeof window !== "undefined" && "BarcodeDetector" in window && !!navigator.mediaDevices?.getUserMedia;
}
