/** The bottom sheets and full screens for each state of the conversation. */

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { englishWords, formatRupees, hindiWords } from "../command/numbers";
import type { Action } from "../command/parse";
import type { AppContact } from "../dialogue/contacts";
import type { Event, State } from "../dialogue/machine";
import { UI, type UIText } from "./text";

interface Props {
  state: State;
  contacts: AppContact[];
  transcript: string;
  dispatch: (e: Event) => void;
  /** Real mode: real UPI app, calls and WhatsApp. */
  real: boolean;
  /** Taps that may open another app; App handles them so the link opens inside the tap. */
  onConfirmTap: () => void;
  onLaunch: () => void;
  onRetryUpi: () => void;
  onCopyUpi: () => Promise<boolean>;
  onEditContact: (id: string) => void;
}

export function Avatar({ name, size = 56 }: { name: string; size?: number }) {
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
  const hue = [...name].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 360, 7);
  return (
    <div className="avatar" style={{ width: size, height: size, background: `hsl(${hue} 55% 42%)`, fontSize: size * 0.38 }} aria-hidden>
      {initials}
    </div>
  );
}

function Sheet({ children, label, warn }: { children: ReactNode; label: string; warn?: boolean }) {
  return (
    <div className="sheet-backdrop">
      <section className={`sheet${warn ? " sheet-warn" : ""}`} role="dialog" aria-label={label}>
        {children}
      </section>
    </div>
  );
}

function Heard({ transcript }: { transcript: string }) {
  return transcript ? <p className="sheet-transcript">“{transcript}”</p> : null;
}

function ReplyLine({ state }: { state: State }) {
  return state.reply ? (
    <p className="sheet-reply" aria-live="polite">
      {state.reply.card}
    </p>
  ) : null;
}

function ContactButton({ c, onPick, n }: { c: AppContact; onPick: () => void; n?: number }) {
  return (
    <button className="contact-row" onClick={onPick}>
      {n !== undefined && <span className="row-number">{n}</span>}
      <Avatar name={c.name} size={40} />
      <span className="row-name">{c.name}</span>
    </button>
  );
}

function ActionButtons({ t, onChoose, selected }: { t: UIText; onChoose: (a: Action) => void; selected?: Action }) {
  const items: [Action, string][] = [
    ["pay", t.actionPay],
    ["call", t.actionCall],
    ["message", t.actionMessage],
  ];
  return (
    <div className="action-row">
      {items.map(([a, label]) => (
        <button key={a} className={`chip${selected === a ? " chip-on" : ""}`} onClick={() => onChoose(a)}>
          {label}
        </button>
      ))}
    </div>
  );
}

function PickList({ state, contacts, dispatch, t }: Props & { t: UIText }) {
  const screen = state.screen;
  const [query, setQuery] = useState("");
  const all = useMemo(() => [...contacts].sort((a, b) => a.name.localeCompare(b.name)), [contacts]);
  if (screen.kind !== "pick") return null;
  const q = query.trim().toLowerCase();
  const shown = q ? all.filter((c) => c.name.toLowerCase().includes(q) || c.aliases?.some((a) => a.toLowerCase().includes(q))) : all;
  return (
    <>
      {!screen.draft.action && <ActionButtons t={t} selected={screen.draft.action} onChoose={(action) => dispatch({ type: "chooseAction", action })} />}
      <input className="search" type="search" placeholder={t.search} value={query} onChange={(e) => setQuery(e.target.value)} />
      {!q && screen.suggestions.length > 0 && (
        <>
          <h3 className="list-heading">{t.similar}</h3>
          {screen.suggestions.map((c) => (
            <ContactButton key={c.id} c={c} onPick={() => dispatch({ type: "pickContact", id: c.id })} />
          ))}
        </>
      )}
      <h3 className="list-heading">{t.allContacts}</h3>
      <div className="contact-list">
        {shown.map((c) => (
          <ContactButton key={c.id} c={c} onPick={() => dispatch({ type: "pickContact", id: c.id })} />
        ))}
      </div>
    </>
  );
}

function CallScreen({ c, t, onEnd }: { c: AppContact; t: UIText; onEnd: () => void }) {
  const [secs, setSecs] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setSecs((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, []);
  const mm = String(Math.floor(secs / 60)).padStart(2, "0");
  const ss = String(secs % 60).padStart(2, "0");
  return (
    <div className="fullscreen call-screen" role="dialog" aria-label={t.calling}>
      <Avatar name={c.name} size={112} />
      <p className="done-name">{c.name}</p>
      <p className="muted">{c.phone}</p>
      <p className="call-status">{t.calling}</p>
      <p className="call-timer">
        {mm}:{ss}
      </p>
      <button className="btn btn-end" onClick={onEnd}>
        {t.end}
      </button>
    </div>
  );
}

function UpiRetry(props: Props & { t: UIText }) {
  const { state, t } = props;
  const [copied, setCopied] = useState(false);
  if (state.screen.kind !== "upiRetry") return null;
  const c = state.screen.draft.contact!;
  return (
    <Sheet label={state.reply?.card ?? c.name}>
      <p className="real-badge">{t.realMoney}</p>
      <div className="who">
        <Avatar name={c.name} />
        <div>
          <p className="who-name">{c.name}</p>
          <p className="muted">
            {formatRupees(state.screen.draft.amount ?? 0)} · {t.upiIdLabel}: {c.upiId}
          </p>
        </div>
      </div>
      <ReplyLine state={state} />
      <button className="btn btn-pay" onClick={props.onRetryUpi}>
        {t.tryAgain}
      </button>
      <button className="btn btn-secondary" onClick={async () => setCopied(await props.onCopyUpi())}>
        {copied ? t.copied : t.copyUpi}
      </button>
      <button className="btn btn-secondary" onClick={() => props.dispatch({ type: "cancel" })}>
        {t.cancel}
      </button>
    </Sheet>
  );
}

export function Sheets(props: Props) {
  const { state, dispatch, transcript, real } = props;
  const t = UI[state.lang];
  const screen = state.screen;
  const cancel = () => dispatch({ type: "cancel" });
  const cancelButton = (
    <button className="btn btn-secondary" onClick={cancel}>
      {t.cancel}
    </button>
  );
  const words = state.lang === "english" ? englishWords : hindiWords;

  switch (screen.kind) {
    case "home":
      return null;

    case "confirm": {
      const d = screen.draft;
      const c = d.contact!;
      const amt = formatRupees(d.amount ?? 0);
      const showHeard = d.heard && d.heard.toLowerCase().replace(/\s+/g, "") !== c.name.toLowerCase().replace(/\s+/g, "");
      const primary =
        d.action === "pay" ? (screen.big ? t.payBig(amt) : t.pay(amt)) : d.action === "call" ? t.call : t.message;
      return (
        <Sheet label={state.reply?.card ?? c.name} warn={screen.big}>
          {real && d.action === "pay" && <p className="real-badge">{t.realMoney}</p>}
          <Heard transcript={transcript} />
          <div className="who">
            <Avatar name={c.name} />
            <div>
              <p className="who-name">{c.name}</p>
              {real && d.action === "pay" && c.upiId && (
                <p className="muted">
                  {t.upiIdLabel}: {c.upiId}
                </p>
              )}
              {showHeard && (
                <p className="muted">
                  {t.you_said}: {d.heard}
                </p>
              )}
            </div>
          </div>
          {d.action === "pay" && (
            <div className="amount">
              <p className="amount-digits">{amt}</p>
              <p className="muted">{words(d.amount ?? 0)}</p>
            </div>
          )}
          {d.action === "message" && d.messageText && <p className="bubble">{d.messageText}</p>}
          <ReplyLine state={state} />
          <button
            className={`btn ${d.action === "pay" ? "btn-pay" : "btn-primary"}${state.pulse ? " pulse" : ""}`}
            onClick={props.onConfirmTap}
          >
            {primary}
          </button>
          {cancelButton}
        </Sheet>
      );
    }

    case "choose":
      return (
        <Sheet label={state.reply?.card ?? ""}>
          <Heard transcript={transcript} />
          <ReplyLine state={state} />
          {screen.options.map((c, i) => (
            <ContactButton key={c.id} c={c} n={i + 1} onPick={() => dispatch({ type: "pickContact", id: c.id })} />
          ))}
          <button className="btn btn-secondary" onClick={() => dispatch({ type: "someoneElse" })}>
            {t.someoneElse}
          </button>
          {cancelButton}
        </Sheet>
      );

    case "checkName":
      return (
        <Sheet label={state.reply?.card ?? ""}>
          <Heard transcript={transcript} />
          <ReplyLine state={state} />
          <div className="who">
            <Avatar name={screen.option.name} />
            <p className="who-name">{screen.option.name}</p>
          </div>
          <button className="btn btn-primary" onClick={() => dispatch({ type: "yesTap" })}>
            {t.yes}
          </button>
          <button className="btn btn-secondary" onClick={() => dispatch({ type: "someoneElse" })}>
            {t.someoneElse}
          </button>
          {cancelButton}
        </Sheet>
      );

    case "pick":
      return (
        <Sheet label={state.reply?.card ?? ""}>
          <Heard transcript={transcript} />
          <ReplyLine state={state} />
          <PickList {...props} t={t} />
          {cancelButton}
        </Sheet>
      );

    case "askAmount":
      return (
        <Sheet label={state.reply?.card ?? ""}>
          <Heard transcript={transcript} />
          <div className="who">
            <Avatar name={screen.draft.contact!.name} />
            <p className="who-name">{screen.draft.contact!.name}</p>
          </div>
          <ReplyLine state={state} />
          <div className="action-row">
            {[100, 200, 500, 1000].map((a) => (
              <button key={a} className="chip" onClick={() => dispatch({ type: "setAmount", amount: a })}>
                {formatRupees(a)}
              </button>
            ))}
          </div>
          {cancelButton}
        </Sheet>
      );

    case "askAction":
      return (
        <Sheet label={state.reply?.card ?? ""}>
          <Heard transcript={transcript} />
          <div className="who">
            <Avatar name={screen.draft.contact!.name} />
            <p className="who-name">{screen.draft.contact!.name}</p>
          </div>
          <ReplyLine state={state} />
          <ActionButtons t={t} onChoose={(action) => dispatch({ type: "chooseAction", action })} />
          {cancelButton}
        </Sheet>
      );

    case "handoff":
      return (
        <div className="fullscreen" role="dialog" aria-label={t.handoff}>
          <div className="spinner" aria-hidden />
          <p className="handoff-text">{screen.real ? t.realHandoff : t.handoff}</p>
          <ReplyLine state={state} />
          {screen.real && cancelButton}
        </div>
      );

    case "launch": {
      const c = screen.draft.contact!;
      return (
        <Sheet label={state.reply?.card ?? c.name}>
          <div className="who">
            <Avatar name={c.name} />
            <div>
              <p className="who-name">{c.name}</p>
              <p className="muted">{c.phone}</p>
            </div>
          </div>
          {screen.draft.action === "message" && screen.draft.messageText && <p className="bubble">{screen.draft.messageText}</p>}
          <ReplyLine state={state} />
          <button className="btn btn-primary" onClick={props.onLaunch}>
            {screen.draft.action === "call" ? t.launchCall : t.launchWhatsApp}
          </button>
          {cancelButton}
        </Sheet>
      );
    }

    case "needDetail": {
      const c = screen.draft.contact!;
      return (
        <Sheet label={state.reply?.card ?? c.name}>
          <Heard transcript={transcript} />
          <div className="who">
            <Avatar name={c.name} />
            <p className="who-name">{c.name}</p>
          </div>
          <ReplyLine state={state} />
          <button className="btn btn-primary" onClick={() => props.onEditContact(c.id)}>
            {t.addInContacts}
          </button>
          {cancelButton}
        </Sheet>
      );
    }

    case "paidCheck": {
      const c = screen.draft.contact!;
      return (
        <Sheet label={state.reply?.card ?? c.name}>
          <p className="real-badge">{t.realMoney}</p>
          <div className="who">
            <Avatar name={c.name} />
            <div>
              <p className="who-name">{c.name}</p>
              <p className="muted">{formatRupees(screen.draft.amount ?? 0)}</p>
            </div>
          </div>
          <ReplyLine state={state} />
          <button className="btn btn-pay" onClick={() => dispatch({ type: "paidAnswer", paid: true })}>
            {t.yes}
          </button>
          <button className="btn btn-secondary" onClick={() => dispatch({ type: "paidAnswer", paid: false })}>
            {t.no}
          </button>
        </Sheet>
      );
    }

    case "upiRetry":
      return <UpiRetry {...props} t={t} />;

    case "done": {
      const d = screen.draft;
      const c = d.contact!;
      if (screen.real && d.action === "call") {
        return (
          <div className="fullscreen" role="dialog" aria-label={t.phoneOpened}>
            <Avatar name={c.name} size={112} />
            <p className="done-name">{c.name}</p>
            <p className="handoff-text">{t.phoneOpened}</p>
          </div>
        );
      }
      if (screen.real && d.action === "message") {
        return (
          <div className="fullscreen whatsapp" role="dialog" aria-label={t.whatsAppOpened}>
            <p className="done-name">{c.name}</p>
            {d.messageText && <p className="wa-bubble">{d.messageText}</p>}
            <p className="handoff-text">{t.whatsAppOpened}</p>
          </div>
        );
      }
      if (screen.reported) {
        return (
          <div className="fullscreen paid" role="dialog" aria-label={state.reply?.card}>
            <div className="tick" aria-hidden>
              ✓
            </div>
            <ReplyLine state={state} />
            <p className="muted">{t.checkHistory}</p>
          </div>
        );
      }
      if (d.action === "call") return <CallScreen c={c} t={t} onEnd={() => dispatch({ type: "finish" })} />;
      if (d.action === "message") {
        const digits = (c.phone ?? "").replace(/\D/g, "");
        return (
          <div className="fullscreen whatsapp" role="dialog" aria-label={state.reply?.card}>
            <p className="done-name">{c.name}</p>
            <p className="wa-bubble">{d.messageText || "👋"}</p>
            <ReplyLine state={state} />
            {digits && (
              <a className="wa-link" href={`https://wa.me/${digits}?text=${encodeURIComponent(d.messageText ?? "")}`} target="_blank" rel="noreferrer">
                {t.openWhatsApp}
              </a>
            )}
          </div>
        );
      }
      const amt = formatRupees(d.amount ?? 0);
      return (
        <div className="fullscreen paid" role="dialog" aria-label={state.reply?.card}>
          <div className="tick" aria-hidden>
            ✓
          </div>
          <p className="paid-amount">{t.sent(amt)}</p>
          <p className="done-name">{c.name}</p>
          <p className="muted">UPI Ref: {screen.ref}</p>
        </div>
      );
    }
  }
}
