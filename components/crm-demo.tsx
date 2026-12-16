"use client";

import { TriangleAlert } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { CrmPanel, Sheet } from "@/components/crm/crm-panel";
import { Phone, type PhoneMessage } from "@/components/crm/phone";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { CLINIC_NAME, type Locale, nextSlots, slotTime } from "@/lib/crm/clinic";
import { greeting, type Reply, replyFor } from "@/lib/crm/replies";
import { SCRIPTS } from "@/lib/crm/scripts";
import { type Action, type Conversation, crmReducer, newConversation } from "@/lib/crm/state";
import { useI18n } from "@/lib/i18n-context";
import type { Translations } from "@/lib/translations";
import { cn } from "@/lib/utils";

export type Mode = "patient" | "executive" | "both";
const MODES: Mode[] = ["patient", "executive", "both"];
type T = Translations["crm"];
type Outgoing = Reply & { offered: Conversation["offered"] };

const YOU = "you";
const TYPING_MS = 900;
const SCRIPT_GAP_MS = 2000;
const SCRIPT_NEXT_MS = 1500;

/** CRM simulado de una clínica: el visitante elige cómo probarlo y todo corre en su navegador. */
export function CrmDemo() {
  const t = useI18n().t.crm;
  const [mode, setMode] = useState<Mode | null>(null);

  return (
    <section className="flex flex-col gap-4">
      <p
        role="note"
        className="flex items-start gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-900 dark:text-amber-200"
      >
        <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
        {t.healthNotice}
      </p>
      {mode === null ? (
        <ModePicker t={t} onPick={setMode} />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted-foreground">{t.modeLabel}:</span>
            <span className="font-medium">{t.modes[mode].title}</span>
            <Button variant="ghost" size="sm" onClick={() => setMode(null)}>
              {t.changeMode}
            </Button>
          </div>
          {/* La clave reinicia todo (estado y temporizadores) al cambiar de modo. */}
          <Session key={mode} mode={mode} t={t} />
        </>
      )}
      <p className="text-center text-sm text-muted-foreground">{t.realVersion}</p>
    </section>
  );
}

function ModePicker({ t, onPick }: { t: T; onPick: (m: Mode) => void }) {
  return (
    <div className="flex flex-col items-center gap-4">
      <h2 className="font-display text-2xl font-semibold">{t.chooseMode}</h2>
      <div className="grid w-full gap-3 sm:grid-cols-3">
        {MODES.map((m) => (
          <Button
            key={m}
            variant="outline"
            className="flex h-auto flex-col items-start gap-1 whitespace-normal p-4 text-left"
            onClick={() => onPick(m)}
          >
            <span className="text-base font-semibold">{t.modes[m].title}</span>
            <span className="text-sm font-normal text-muted-foreground">{t.modes[m].text}</span>
          </Button>
        ))}
      </div>
    </div>
  );
}

// En "ambos lados" los pacientes de ejemplo quedan con su primer mensaje como contexto, sin avanzar.
function initialConversations(mode: Mode, you: string, locale: Locale) {
  const scripted = mode === "patient" ? [] : SCRIPTS.map((s) => newConversation(s.id, s.name));
  const start = [...(mode === "executive" ? [] : [newConversation(YOU, you)]), ...scripted];
  if (mode !== "both") return start;
  return SCRIPTS.reduce(
    (state, s) =>
      crmReducer(state, { type: "patient", id: s.id, text: s.steps[locale][0], now: 0 }),
    start
  );
}

/** Resumen corto de lo que cambió en la ficha, para el lector de pantalla. */
function sheetChanges(prev: Conversation | undefined, next: Conversation, t: T) {
  const changes: string[] = [];
  if (next.contact.rut && !prev?.contact.rut)
    changes.push(`${t.fields.rut} ${next.contact.rut.masked}`);
  if (next.intent && next.intent.value !== prev?.intent?.value)
    changes.push(`${t.fields.intent} ${t.intents[next.intent.value]}`);
  if (next.guardrail && next.guardrail !== prev?.guardrail)
    changes.push(t.guardrails[next.guardrail]);
  if (next.stage !== prev?.stage) changes.push(`${t.fields.stage} ${t.stages[next.stage]}`);
  return changes.join(", ");
}

function Session({ mode, t }: { mode: Mode; t: T }) {
  const { locale } = useI18n();
  const clinic = CLINIC_NAME[locale];
  const [conversations, setConversations] = useState(() =>
    initialConversations(mode, t.you, locale)
  );
  const state = useRef(conversations);
  const [phone, setPhone] = useState<PhoneMessage[]>([{ from: "clinic", text: greeting(locale) }]);
  const [typing, setTyping] = useState(false);
  const [selected, setSelected] = useState(mode === "executive" ? SCRIPTS[0].id : YOU);
  const [pending, setPending] = useState<Record<string, Outgoing>>({});
  const [live, setLive] = useState("");
  const [showSheet, setShowSheet] = useState(false);
  const [tab, setTab] = useState<"patient" | "crm">("patient");
  const [news, setNews] = useState(false);
  const steps = useRef<Record<string, number>>({});
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());

  const later = (ms: number, fn: () => void) => {
    const id = setTimeout(() => {
      timers.current.delete(id);
      fn();
    }, ms);
    timers.current.add(id);
  };
  useEffect(() => {
    const pendingTimers = timers.current;
    return () => {
      for (const id of pendingTimers) clearTimeout(id);
    };
  }, []);

  function dispatch(action: Action) {
    const next = crmReducer(state.current, action);
    state.current = next;
    setConversations(next);
    return next;
  }
  const find = (id: string) => state.current.find((c) => c.id === id);

  function scriptText(id: string, step: number) {
    const text = SCRIPTS.find((s) => s.id === id)?.steps[locale][step];
    const offered = find(id)?.offered ?? [];
    const slot = offered[1] ?? offered[0] ?? nextSlots(new Date())[0];
    return text?.replace("{slot}", slotTime(slot));
  }

  function sendClinic(id: string, reply: Outgoing) {
    dispatch({
      type: "clinic",
      id,
      text: reply.text,
      quoted: reply.quoted,
      offered: reply.offered,
      now: Date.now(),
    });
    setPending(({ [id]: _, ...rest }) => rest);
    if (id === YOU) {
      setPhone((p) => [...p, { from: "clinic", text: reply.text }]);
      setLive(`${clinic}: ${reply.text}`);
    }
    const next = (steps.current[id] ?? 0) + 1;
    const text = id !== YOU && scriptText(id, next);
    if (text) {
      steps.current[id] = next;
      later(SCRIPT_NEXT_MS, () => sendPatient(id, text));
    }
  }

  function respond(c: Conversation) {
    const reply = replyFor(c, new Date(), locale);
    if (c.id !== YOU) {
      setPending((p) => ({ ...p, [c.id]: reply }));
      return;
    }
    setTyping(true);
    later(TYPING_MS, () => {
      setTyping(false);
      sendClinic(c.id, reply);
    });
  }

  function sendPatient(id: string, text: string) {
    if (!text.trim()) return;
    const prev = find(id);
    if (id === YOU) setPhone((p) => [...p, { from: "patient", text }]);
    const c = dispatch({ type: "patient", id, text, now: Date.now() }).find((x) => x.id === id);
    if (!c) return;
    const changes = sheetChanges(prev, c, t);
    setLive(
      `${t.announce.message.replace("{name}", c.contact.name ?? c.name).replace("{text}", c.messages.at(-1)?.text ?? "")}${changes ? `. ${t.announce.sheet.replace("{changes}", changes)}` : ""}`
    );
    if (tab === "patient") setNews(true);
    respond(c);
  }

  // En el modo ejecutivo los pacientes de ejemplo escriben su primer mensaje, escalonados.
  // biome-ignore lint/correctness/useExhaustiveDependencies: solo al empezar la sesión.
  useEffect(() => {
    if (mode !== "executive") return;
    SCRIPTS.forEach((s, i) => {
      steps.current[s.id] = 0;
      later(i * SCRIPT_GAP_MS, () => sendPatient(s.id, s.steps[locale][0]));
    });
  }, []);

  const current = conversations.find((c) => c.id === selected);
  const select = (id: string) => {
    setSelected(id);
    dispatch({ type: "read", id });
  };
  const onStage = (id: string, stage: Conversation["stage"]) =>
    dispatch({ type: "stage", id, stage });
  const outgoing = current && pending[current.id];
  const suggestion: ReactNode = outgoing && current && (
    <ReplyBox
      key={`${current.id}-${current.messages.length}`}
      reply={outgoing}
      t={t}
      onSend={(text) => sendClinic(current.id, { ...outgoing, text })}
    />
  );

  const phoneView = (
    <Phone
      clinic={clinic}
      messages={phone}
      typing={typing}
      onSend={(text) => sendPatient(YOU, text)}
      t={t}
    />
  );
  const crmView = (
    <CrmPanel
      conversations={conversations}
      selected={selected}
      onSelect={select}
      onStage={onStage}
      suggestion={suggestion}
      t={t}
      locale={locale}
    />
  );
  const you = conversations.find((c) => c.id === YOU);

  return (
    <div className="flex flex-col gap-4">
      <p aria-live="polite" className="sr-only">
        {live}
      </p>
      {mode === "patient" && (
        <div className="flex flex-col items-center gap-3">
          {phoneView}
          <Button
            variant="outline"
            onClick={() => setShowSheet((s) => !s)}
            aria-expanded={showSheet}
          >
            {showSheet ? t.hideSheet : t.showSheet}
          </Button>
          {showSheet && you && (
            <div className="w-full max-w-sm rounded-lg border border-border bg-card p-4">
              <Sheet c={you} t={t} locale={locale} onStage={(s) => onStage(YOU, s)} />
            </div>
          )}
        </div>
      )}
      {mode === "executive" && crmView}
      {mode === "both" && (
        <>
          <div className="flex gap-2 lg:hidden">
            {(["patient", "crm"] as const).map((v) => (
              <Button
                key={v}
                variant={tab === v ? "default" : "outline"}
                aria-pressed={tab === v}
                onClick={() => {
                  setTab(v);
                  if (v === "crm") setNews(false);
                }}
              >
                {t.tabs[v]}
                {v === "crm" && news && tab !== "crm" && (
                  <span
                    className="ml-1 size-2 rounded-full bg-amber-500"
                    role="img"
                    aria-label={t.tabs.news}
                  />
                )}
              </Button>
            ))}
          </div>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[20rem_minmax(0,1fr)] lg:items-start">
            <div className={cn(tab !== "patient" && "hidden", "lg:block")}>{phoneView}</div>
            <div className={cn(tab !== "crm" && "hidden", "lg:block")}>{crmView}</div>
          </div>
        </>
      )}
    </div>
  );
}

/** Respuesta propuesta que el ejecutivo revisa, edita y envía. */
function ReplyBox({ reply, t, onSend }: { reply: Outgoing; t: T; onSend: (text: string) => void }) {
  const [text, setText] = useState(reply.text);
  return (
    <div className="flex flex-col gap-2 rounded-md border border-dashed border-foreground/30 p-2">
      <span className="text-xs text-muted-foreground">{t.suggestion.title}</span>
      <Textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        aria-label={t.suggestion.title}
        rows={3}
      />
      <Button size="sm" className="self-end" onClick={() => text.trim() && onSend(text)}>
        {t.suggestion.send}
      </Button>
    </div>
  );
}
