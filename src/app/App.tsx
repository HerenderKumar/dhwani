/**
 * Dhwani's single page. Voice comes in through Wispr Flow, which types into
 * an input that always has focus; there is no text box to type in.
 *
 * Demo mode mocks payments, calls and WhatsApp. Real mode opens the user's
 * own UPI app (which asks for their PIN or fingerprint), phone app and
 * WhatsApp. Dhwani never moves money and never sees a PIN.
 */

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { DEMO_CONTACTS, type AppContact } from "../dialogue/contacts";
import { initialState, makeEnv, step, type Draft, type Event, type State } from "../dialogue/machine";
import { buildUpiLink, isValidUpiId, telLink, whatsAppLink } from "../dialogue/upi";
import {
  canImportContacts,
  canScanQr,
  copyText,
  importPhoneContacts,
  loadContacts,
  loadRecent,
  loadSettings,
  makeRef,
  openAppLink,
  openWebLink,
  saveContacts,
  saveRecent,
  saveSettings,
  speak,
  stopSpeaking,
  type InputStyle,
  type RecentItem,
  type Settings,
} from "./platform";
import { QrScanner } from "./QrScanner";
import { Avatar, Sheets } from "./Sheets";
import { UI } from "./text";

/** Test sentences for the Debug panel. Demos are done by speaking. */
const DEMO_TRANSCRIPTS = [
  "Sharma ji ko paanch sau bhej do",
  "Gyaneshwar ko message karo ki maal kal aayega",
  "Rahul ko call karo",
  "Send 2000 to Harshvardhan",
  "शर्मा जी को five hundred भेजो",
  "Bikash ko 300 bhejo",
  "Subramanian ko 300 bhejo",
  "umm Rahul ko, nahi nahi, Priya ko 200 bhejo",
  "Raju ko call karo Priya ko 200 bhejo",
  "Priya ko kal 500 bhejo",
  "Sharma ji ko teen hazaar bhejo",
  "Bablu ko call karo",
  "Sharma ji",
];

function MicIcon() {
  return (
    <svg viewBox="0 0 24 24" width="56" height="56" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      <rect x="9" y="3" width="6" height="12" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3M8.5 21h7" />
    </svg>
  );
}

function DebugPanel({ state, onRun }: { state: State; onRun: (text: string) => void }) {
  const tr = state.trace;
  return (
    <section className="debug" aria-label="Why this contact?">
      <h2>Why this contact?</h2>
      {tr ? (
        <dl>
          <dt>Transcript</dt>
          <dd>{tr.transcript || "(empty)"}</dd>
          <dt>Roman words</dt>
          <dd>{tr.parsed?.words.map((w) => w.roman).join(" ") || "—"}</dd>
          <dt>Action · amount · message</dt>
          <dd>
            {tr.parsed?.action ?? "—"} · {tr.parsed?.amount ?? "—"} · {tr.parsed?.messageText ?? "—"}
            {tr.parsed?.tomorrow ? " · kal = tomorrow" : ""}
            {tr.parsed?.twoCommands ? " · two commands" : ""}
          </dd>
          <dt>Words searched for a name</dt>
          <dd>{tr.parsed?.nameText || "—"}</dd>
          <dt>Top contacts (sound similarity)</dt>
          <dd>
            {tr.candidates.length
              ? tr.candidates.map((c) => `${c.contact.name} ${c.similarity.toFixed(2)} (“${c.span.text}”${c.how === "short-form" ? ", short form" : ""})`).join(" · ")
              : "none"}
          </dd>
          <dt>Decision</dt>
          <dd>{tr.decision}</dd>
        </dl>
      ) : (
        <p className="muted">Say something first.</p>
      )}
      <h2>Demo transcripts (testing only)</h2>
      <div className="demo-list">
        {DEMO_TRANSCRIPTS.map((t) => (
          <button key={t} className="demo" onClick={() => onRun(t)}>
            {t}
          </button>
        ))}
      </div>
    </section>
  );
}

const CONSENT_TEXT =
  "Dhwani will read the names and phone numbers of the contacts you pick. " +
  "They are stored only on this phone, used only to understand your voice commands, " +
  "and you can delete them any time with \"Delete all contacts\". Continue?";

function ContactsView({
  contacts,
  onChange,
  onClose,
  editId,
}: {
  contacts: AppContact[];
  onChange: (c: AppContact[]) => void;
  onClose: () => void;
  editId?: string;
}) {
  const initial = contacts.find((c) => c.id === editId) ?? null;
  const [editing, setEditing] = useState<AppContact | null>(initial);
  const [name, setName] = useState(initial?.name ?? "");
  const [phone, setPhone] = useState(initial?.phone ?? "");
  const [upiId, setUpiId] = useState(initial?.upiId ?? "");
  const [aliases, setAliases] = useState(initial?.aliases?.join(", ") ?? "");
  const [error, setError] = useState("");
  const [scanning, setScanning] = useState(false);
  const sorted = [...contacts].sort((a, b) => a.name.localeCompare(b.name));

  const startEdit = (c: AppContact | null) => {
    setEditing(c);
    setName(c?.name ?? "");
    setPhone(c?.phone ?? "");
    setUpiId(c?.upiId ?? "");
    setAliases(c?.aliases?.join(", ") ?? "");
    setError("");
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError("Name is required.");
    if (upiId.trim() && !isValidUpiId(upiId)) return setError("That doesn't look like a UPI ID (name@bank).");
    const list = aliases.split(",").map((a) => a.trim()).filter(Boolean);
    const next: AppContact = {
      id: editing?.id ?? `u${Date.now()}`,
      name: name.trim(),
      ...(phone.trim() ? { phone: phone.trim() } : {}),
      ...(upiId.trim() ? { upiId: upiId.trim() } : {}),
      ...(list.length ? { aliases: list } : {}),
    };
    onChange(editing ? contacts.map((c) => (c.id === editing.id ? next : c)) : [...contacts, next]);
    startEdit(null);
  };

  const importFromPhone = async () => {
    if (!window.confirm(CONSENT_TEXT)) return;
    try {
      const picked = await importPhoneContacts();
      const known = new Set(contacts.map((c) => `${c.name}|${c.phone ?? ""}`));
      onChange([...contacts, ...picked.filter((c) => !known.has(`${c.name}|${c.phone ?? ""}`))]);
    } catch {
      setError("Couldn't open the phone's contacts.");
    }
  };

  const onFound = useCallback((id: string, payeeName?: string) => {
    setUpiId(id);
    setName((n) => n || payeeName || "");
    setScanning(false);
  }, []);

  if (scanning) return <QrScanner onFound={onFound} onClose={() => setScanning(false)} />;

  return (
    <main className="contacts-view">
      <header className="topbar">
        <button className="link" onClick={onClose}>
          ← Back
        </button>
        <h1>Contacts</h1>
        <span />
      </header>
      <form className="contact-form" onSubmit={submit}>
        <h2>{editing ? `Edit ${editing.name}` : "Add a contact"}</h2>
        <input placeholder="Name, as saved (e.g. Sharma Ji)" value={name} onChange={(e) => setName(e.target.value)} />
        <input placeholder="Phone (+91 …)" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
        <div className="upi-row">
          <input placeholder="UPI ID for payments (name@bank)" value={upiId} onChange={(e) => setUpiId(e.target.value)} autoCapitalize="none" />
          {canScanQr() && (
            <button type="button" className="btn btn-secondary scan-button" onClick={() => setScanning(true)}>
              Scan QR
            </button>
          )}
        </div>
        <input placeholder="Other names, comma-separated (e.g. Subramanian, Subbu)" value={aliases} onChange={(e) => setAliases(e.target.value)} />
        {error && <p className="form-error">{error}</p>}
        <div className="form-buttons">
          <button className="btn btn-primary" type="submit">
            {editing ? "Save" : "Add"}
          </button>
          {editing && (
            <button className="btn btn-secondary" type="button" onClick={() => startEdit(null)}>
              Cancel
            </button>
          )}
        </div>
      </form>
      {canImportContacts() && (
        <button className="btn btn-secondary" onClick={importFromPhone}>
          Import from phone
        </button>
      )}
      <ul className="contact-table">
        {sorted.map((c) => (
          <li key={c.id}>
            <Avatar name={c.name} size={40} />
            <div className="contact-meta">
              <strong>{c.name}</strong>
              <span className="muted">
                {c.phone}
                {c.upiId ? ` · ${c.upiId}` : ""}
                {c.aliases?.length ? ` · also: ${c.aliases.join(", ")}` : ""}
              </span>
            </div>
            <button className="link" onClick={() => startEdit(c)}>
              Edit
            </button>
            <button className="link danger" onClick={() => onChange(contacts.filter((x) => x.id !== c.id))}>
              Delete
            </button>
          </li>
        ))}
      </ul>
      <div className="form-buttons">
        <button className="btn btn-secondary" onClick={() => window.confirm("Replace all contacts with the demo contacts?") && onChange(DEMO_CONTACTS)}>
          Reset to demo
        </button>
        <button className="btn btn-secondary danger-text" onClick={() => window.confirm("Delete every contact from this phone?") && onChange([])}>
          Delete all contacts
        </button>
      </div>
    </main>
  );
}

const INPUT_STYLES: [InputStyle, string, string][] = [
  ["hidden", "Hidden", "Off-screen input. Best on a laptop."],
  ["underMic", "On the page, no keyboard", "For Wispr's Android bubble: the field is on the page but the phone keyboard stays closed."],
  ["visible", "Visible text field", "For iPhone, where Wispr Flow is a keyboard, or if the others don't work."],
];

function SettingsView({ settings, onChange, onClose }: { settings: Settings; onChange: (s: Settings) => void; onClose: () => void }) {
  const setReal = (real: boolean) => {
    if (real && !settings.real) {
      const ok = window.confirm(
        "Real mode opens your own UPI app, phone app and WhatsApp. Payments move real money: your UPI app asks for your PIN or fingerprint. " +
          "Test with ₹1 between your own accounts first. Turn on real mode?",
      );
      if (!ok) return;
    }
    onChange({ ...settings, real });
  };
  return (
    <main className="contacts-view">
      <header className="topbar">
        <button className="link" onClick={onClose}>
          ← Back
        </button>
        <h1>Settings</h1>
        <span />
      </header>

      <section className="setting">
        <h2>Mode</h2>
        <div className="action-row">
          <button className={`chip${!settings.real ? " chip-on" : ""}`} onClick={() => setReal(false)}>
            Demo
          </button>
          <button className={`chip chip-real${settings.real ? " chip-on" : ""}`} onClick={() => setReal(true)}>
            Real
          </button>
        </div>
        <p className="muted">
          {settings.real
            ? "Real: payments open your UPI app; calls open your phone app; messages open WhatsApp. Contacts need a real phone number, and a UPI ID for payments."
            : "Demo: payments, calls and WhatsApp are mocked. No money moves."}
        </p>
      </section>

      <section className="setting">
        <h2>Limit per payment while testing</h2>
        <label className="cap-row">
          ₹
          <input
            type="number"
            min={1}
            max={2000}
            value={settings.testCap}
            onChange={(e) => onChange({ ...settings, testCap: Math.min(2000, Math.max(1, Number(e.target.value) || 1)) })}
          />
        </label>
        <p className="muted">Real mode blocks any payment above this. Start with ₹1.</p>
      </section>

      <section className="setting">
        <h2>Where Wispr types</h2>
        {INPUT_STYLES.map(([value, label, help]) => (
          <label key={value} className="radio-row">
            <input type="radio" name="inputStyle" checked={settings.inputStyle === value} onChange={() => onChange({ ...settings, inputStyle: value })} />
            <span>
              <strong>{label}</strong>
              <span className="muted"> {help}</span>
            </span>
          </label>
        ))}
      </section>
    </main>
  );
}

export function App() {
  const [contacts, setContacts] = useState<AppContact[]>(loadContacts);
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const env = useMemo(() => makeEnv(contacts, { real: settings.real, testCap: settings.testCap }), [contacts, settings.real, settings.testCap]);
  const envRef = useRef(env);
  envRef.current = env;

  const [state, setState] = useState<State>(initialState);
  const dispatch = useCallback((e: Event) => setState((s) => step(s, e, envRef.current)), []);

  const [view, setView] = useState<"main" | "contacts" | "settings">("main");
  const [editId, setEditId] = useState<string | undefined>(undefined);
  const [debug, setDebug] = useState(false);
  const [muted, setMuted] = useState(false);
  const [pending, setPending] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [recent, setRecent] = useState<RecentItem[]>(loadRecent);
  const t = UI[state.lang];

  // --- Wispr input: a field that keeps focus --------------------------------
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const prevLength = useRef(0);

  const runTranscript = useCallback(
    (text: string) => {
      setTranscript(text);
      dispatch({ type: "transcript", text });
    },
    [dispatch],
  );

  const submit = useCallback(() => {
    window.clearTimeout(timer.current);
    const el = inputRef.current;
    if (!el) return;
    const text = el.value.trim();
    el.value = "";
    prevLength.current = 0;
    setPending(false);
    runTranscript(text);
  }, [runTranscript]);

  const onInput = (e: FormEvent<HTMLTextAreaElement>) => {
    stopSpeaking(); // don't talk over the user
    const value = e.currentTarget.value;
    const burst = value.length - prevLength.current >= 3; // Wispr inserts a whole sentence at once
    prevLength.current = value.length;
    window.clearTimeout(timer.current);
    if (!value.trim()) {
      setPending(false);
      return;
    }
    setPending(true);
    timer.current = window.setTimeout(submit, burst ? 300 : 800);
  };

  const focusInput = useCallback(() => {
    if (view !== "main") return;
    const active = document.activeElement as HTMLElement | null;
    const typingElsewhere = active && active !== inputRef.current && ["INPUT", "TEXTAREA", "SELECT"].includes(active.tagName);
    if (!typingElsewhere) inputRef.current?.focus({ preventScroll: true });
  }, [view]);

  useEffect(() => {
    const onUp = () => window.setTimeout(focusInput, 0);
    const onVisible = () => document.visibilityState === "visible" && focusInput();
    document.addEventListener("pointerup", onUp);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", focusInput);
    focusInput();
    return () => {
      document.removeEventListener("pointerup", onUp);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", focusInput);
    };
  }, [focusInput]);

  useEffect(() => {
    window.setTimeout(focusInput, 0);
  }, [state.screen.kind, focusInput]);

  // --- Speech --------------------------------------------------------------
  useEffect(() => {
    if (state.reply && !muted) speak(state.reply.speech, state.lang);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.replyCount]);

  // --- Opening other apps: always inside the user's tap ---------------------
  const openContact = (d: Draft) => {
    const phone = d.contact?.phone;
    if (!phone) return;
    if (d.action === "call") openAppLink(telLink(phone));
    else openWebLink(whatsAppLink(phone, d.messageText));
  };

  const openUpi = (d: Draft) => {
    const c = d.contact;
    if (c?.upiId && d.amount) openAppLink(buildUpiLink({ upiId: c.upiId, name: c.name, amount: d.amount }));
  };

  const onConfirmTap = () => {
    const screen = state.screen;
    if (settings.real && screen.kind === "confirm") {
      const next = step(state, { type: "confirmTap" }, env);
      if (next.screen.kind === "handoff") openUpi(screen.draft);
      else if (next.screen.kind === "done") openContact(screen.draft);
    }
    dispatch({ type: "confirmTap" });
  };

  const onLaunch = () => {
    if (state.screen.kind === "launch") openContact(state.screen.draft);
    dispatch({ type: "launched" });
  };

  const onRetryUpi = () => {
    if (state.screen.kind === "upiRetry") openUpi(state.screen.draft);
    dispatch({ type: "retryUpi" });
  };

  const onCopyUpi = async () => {
    const screen = state.screen;
    const id = "draft" in screen ? screen.draft.contact?.upiId : undefined;
    return id ? copyText(id) : false;
  };

  const onEditContact = (id: string) => {
    setEditId(id);
    setView("contacts");
  };

  // --- Timers and the trip to the UPI app ----------------------------------
  useEffect(() => {
    const screen = state.screen;
    if (screen.kind === "handoff" && !screen.real) {
      const id = window.setTimeout(() => dispatch({ type: "handoffDone", ref: makeRef() }), 1500);
      return () => window.clearTimeout(id);
    }
    if (screen.kind === "handoff" && screen.real) {
      // The UPI app (or Android's app chooser) takes the screen; when the
      // user comes back, ask whether the payment went through.
      let left = document.visibilityState === "hidden";
      let done = false;
      const back = () => {
        if (left && !done) {
          done = true;
          dispatch({ type: "returnedFromUpi" });
        }
      };
      const onVisibility = () => (document.visibilityState === "hidden" ? (left = true) : back());
      const onBlur = () => (left = true);
      document.addEventListener("visibilitychange", onVisibility);
      window.addEventListener("blur", onBlur);
      window.addEventListener("focus", back);
      const id = window.setTimeout(() => {
        if (!left && !done) {
          done = true;
          dispatch({ type: "upiDidNotOpen" });
        }
      }, 3000);
      return () => {
        document.removeEventListener("visibilitychange", onVisibility);
        window.removeEventListener("blur", onBlur);
        window.removeEventListener("focus", back);
        window.clearTimeout(id);
      };
    }
    if (screen.kind === "done") {
      const text = state.reply?.card ?? "";
      setRecent((prev) => {
        const next = [{ text, at: Date.now() }, ...prev].slice(0, 3);
        saveRecent(next);
        return next;
      });
      if (screen.draft.action !== "call" || screen.real) {
        const id = window.setTimeout(() => dispatch({ type: "finish" }), 4000);
        return () => window.clearTimeout(id);
      }
    }
    if (screen.kind === "home") setTranscript((tx) => (state.reply ? tx : ""));
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.screen]);

  const updateContacts = (next: AppContact[]) => {
    setContacts(next);
    saveContacts(next);
  };

  const updateSettings = (next: Settings) => {
    setSettings(next);
    saveSettings(next);
  };

  if (view === "contacts") {
    return (
      <ContactsView
        contacts={contacts}
        onChange={updateContacts}
        editId={editId}
        onClose={() => {
          setView("main");
          setEditId(undefined);
          // Back from adding a UPI ID or phone number: try the command again.
          if (state.screen.kind === "needDetail" && transcript) window.setTimeout(() => runTranscript(transcript), 0);
        }}
      />
    );
  }
  if (view === "settings") return <SettingsView settings={settings} onChange={updateSettings} onClose={() => setView("main")} />;

  const homeReply = state.screen.kind === "home" ? state.reply?.card : undefined;
  const style = settings.inputStyle;
  const input = (
    <textarea
      ref={inputRef}
      className={`wispr-input wispr-${style}`}
      aria-label="Wispr Flow input"
      inputMode={style === "underMic" ? "none" : "text"}
      placeholder={style === "visible" ? t.wisprField : undefined}
      autoFocus
      rows={style === "visible" ? 2 : 1}
      onInput={onInput}
      onKeyDown={(e) => {
        if (e.key === "Enter" && !e.shiftKey) {
          e.preventDefault();
          submit();
        }
      }}
    />
  );

  return (
    <>
      <main className="home">
        <header className="topbar">
          <span className="brand">
            Dhwani {settings.real && <span className="real-pill">REAL</span>}
          </span>
          <span className="topbar-actions">
            <button className="link" onClick={() => setView("contacts")}>
              {t.contacts}
            </button>
            <button className="icon-button" onClick={() => setView("settings")} aria-label={t.settings}>
              ⚙️
            </button>
            <button className="icon-button" onClick={() => setMuted((m) => !m)} aria-label={muted ? "Unmute replies" : "Mute replies"}>
              {muted ? "🔇" : "🔊"}
            </button>
          </span>
        </header>

        <h1 className="heading">{t.heading}</h1>
        {style !== "hidden" && input}
        <button className="mic" onClick={focusInput} aria-label={t.hint}>
          <span className="mic-pulse" aria-hidden />
          <MicIcon />
        </button>
        <p className="hint">{t.hint}</p>
        <p className="status" aria-live="polite">
          {pending ? t.working : transcript ? `“${transcript}”` : " "}
        </p>
        {homeReply && (
          <p className="home-reply" aria-live="polite">
            {homeReply}
          </p>
        )}

        {recent.length > 0 && (
          <section className="recent">
            <h2>{t.recent}</h2>
            <ul>
              {recent.map((r) => (
                <li key={r.at}>
                  <span>{r.text}</span>
                  <span className="muted">{new Date(r.at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <label className="debug-toggle">
          <input type="checkbox" checked={debug} onChange={(e) => setDebug(e.target.checked)} /> Debug
        </label>
        {debug && <DebugPanel state={state} onRun={runTranscript} />}
      </main>

      {style === "hidden" && input}

      <Sheets
        state={state}
        contacts={contacts}
        transcript={transcript}
        dispatch={dispatch}
        real={settings.real}
        onConfirmTap={onConfirmTap}
        onLaunch={onLaunch}
        onRetryUpi={onRetryUpi}
        onCopyUpi={onCopyUpi}
        onEditContact={onEditContact}
      />
    </>
  );
}
