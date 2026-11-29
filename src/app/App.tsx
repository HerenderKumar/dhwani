/**
 * Dhwani's single page. Voice comes in through Wispr Flow, which types into
 * a hidden input that always has focus; there is no visible text box.
 */

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import type { AppContact } from "../dialogue/contacts";
import { DEMO_CONTACTS } from "../dialogue/contacts";
import { initialState, makeEnv, step, type Event, type State } from "../dialogue/machine";
import { loadContacts, loadRecent, makeRef, saveContacts, saveRecent, speak, stopSpeaking, type RecentItem } from "./platform";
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

function ContactsView({ contacts, onChange, onClose }: { contacts: AppContact[]; onChange: (c: AppContact[]) => void; onClose: () => void }) {
  const [editing, setEditing] = useState<AppContact | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [aliases, setAliases] = useState("");
  const sorted = [...contacts].sort((a, b) => a.name.localeCompare(b.name));

  const startEdit = (c: AppContact | null) => {
    setEditing(c);
    setName(c?.name ?? "");
    setPhone(c?.phone ?? "");
    setAliases(c?.aliases?.join(", ") ?? "");
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const list = aliases.split(",").map((a) => a.trim()).filter(Boolean);
    const next: AppContact = { id: editing?.id ?? `u${Date.now()}`, name: name.trim(), phone: phone.trim() || undefined, ...(list.length ? { aliases: list } : {}) };
    onChange(editing ? contacts.map((c) => (c.id === editing.id ? next : c)) : [...contacts, next]);
    startEdit(null);
  };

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
        <input placeholder="Phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
        <input placeholder="Other names, comma-separated (e.g. Subramanian, Subbu)" value={aliases} onChange={(e) => setAliases(e.target.value)} />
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
      <ul className="contact-table">
        {sorted.map((c) => (
          <li key={c.id}>
            <Avatar name={c.name} size={40} />
            <div className="contact-meta">
              <strong>{c.name}</strong>
              <span className="muted">
                {c.phone}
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
      <button className="btn btn-secondary" onClick={() => onChange(DEMO_CONTACTS)}>
        Reset to demo contacts
      </button>
    </main>
  );
}

export function App() {
  const [contacts, setContacts] = useState<AppContact[]>(loadContacts);
  const env = useMemo(() => makeEnv(contacts), [contacts]);
  const envRef = useRef(env);
  envRef.current = env;

  const [state, setState] = useState<State>(initialState);
  const dispatch = useCallback((e: Event) => setState((s) => step(s, e, envRef.current)), []);

  const [view, setView] = useState<"main" | "contacts">("main");
  const [debug, setDebug] = useState(false);
  const [muted, setMuted] = useState(false);
  const [pending, setPending] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [recent, setRecent] = useState<RecentItem[]>(loadRecent);
  const t = UI[state.lang];

  // --- Wispr input: a hidden textarea that keeps focus ---------------------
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

  // Refocus when a sheet opens or closes (its search box may have had focus).
  useEffect(() => {
    window.setTimeout(focusInput, 0);
  }, [state.screen.kind, focusInput]);

  // --- Speech --------------------------------------------------------------
  useEffect(() => {
    if (state.reply && !muted) speak(state.reply.speech, state.lang);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.replyCount]);

  // --- Timers: the mock UPI app, and returning home ------------------------
  useEffect(() => {
    const screen = state.screen;
    if (screen.kind === "handoff") {
      const id = window.setTimeout(() => dispatch({ type: "handoffDone", ref: makeRef() }), 1500);
      return () => window.clearTimeout(id);
    }
    if (screen.kind === "done") {
      const text = state.reply?.card ?? "";
      setRecent((prev) => {
        const next = [{ text, at: Date.now() }, ...prev].slice(0, 3);
        saveRecent(next);
        return next;
      });
      if (screen.draft.action !== "call") {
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

  if (view === "contacts") return <ContactsView contacts={contacts} onChange={updateContacts} onClose={() => setView("main")} />;

  const homeReply = state.screen.kind === "home" ? state.reply?.card : undefined;

  return (
    <>
      <main className="home">
        <header className="topbar">
          <span className="brand">Dhwani</span>
          <span className="topbar-actions">
            <button className="link" onClick={() => setView("contacts")}>
              {t.contacts}
            </button>
            <button className="icon-button" onClick={() => setMuted((m) => !m)} aria-label={muted ? "Unmute replies" : "Mute replies"}>
              {muted ? "🔇" : "🔊"}
            </button>
          </span>
        </header>

        <h1 className="heading">{t.heading}</h1>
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

      <textarea
        ref={inputRef}
        className="wispr-input"
        aria-label="Wispr Flow input"
        autoFocus
        onInput={onInput}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            submit();
          }
        }}
      />

      <Sheets state={state} contacts={contacts} transcript={transcript} dispatch={dispatch} />
    </>
  );
}
