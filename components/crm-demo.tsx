"use client";

import { Sparkles, TriangleAlert } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { CrmPanel, Sheet } from "@/components/crm/crm-panel";
import { Phone, type PhoneMessage } from "@/components/crm/phone";
import { Suggestion } from "@/components/crm/suggestion";
import { playTone } from "@/components/crm/tones";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Switch } from "@/components/ui/switch";
import { CLINIC_NAME, type Locale, nextSlots, slotTime } from "@/lib/crm/clinic";
import { analyzeWithModel } from "@/lib/crm/model";
import { greets, type Reply, replyFor, rulesHeard } from "@/lib/crm/replies";
import { SCRIPTS } from "@/lib/crm/scripts";
import {
  type Action,
  type Conversation,
  crmReducer,
  newConversation,
  patientCount,
  type Stage,
} from "@/lib/crm/state";
import { useI18n } from "@/lib/i18n-context";
import { isLocalLlmReady, loadLocalLlm, looksModest } from "@/lib/local-llm";
import { track } from "@/lib/track";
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
const COUNTDOWN_S = 10;
// Embudo en la analítica: solo eventos y el modo, nunca lo que escribe el visitante.
const DEMO = { demo: "crm" };

/** CRM simulado de una clínica: el visitante elige cómo probarlo y todo corre en su navegador. */
export function CrmDemo() {
  const t = useI18n().t.crm;
  const [mode, setMode] = useState<Mode | null>(null);
  const [sound, setSound] = useState(true);
  const pick = (m: Mode) => {
    track("demo_mode", { ...DEMO, mode: m });
    setMode(m);
  };

  return (
    <section className="flex flex-col gap-4">
      <p
        role="note"
        className="flex items-start gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-900 dark:text-amber-200"
      >
        <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
        {t.healthNotice}
      </p>
      <AiPanel t={t} />
      {mode === null ? (
        <ModePicker t={t} onPick={pick} />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted-foreground">{t.modeLabel}:</span>
            <span className="font-medium">{t.modes[mode].title}</span>
            <Button variant="ghost" size="sm" onClick={() => setMode(null)}>
              {t.changeMode}
            </Button>
            <span className="ml-auto flex items-center gap-2">
              <Switch id="crm-sound" checked={sound} onCheckedChange={setSound} />
              <Label htmlFor="crm-sound">{t.sound}</Label>
            </span>
          </div>
          {/* La clave reinicia todo (estado y temporizadores) al cambiar de modo. */}
          <Session key={mode} mode={mode} sound={sound} t={t} />
        </>
      )}
      <p className="text-center text-sm text-muted-foreground">{t.realVersion}</p>
    </section>
  );
}

/** Activa el modelo local; mientras tanto responden las reglas y las plantillas. */
function AiPanel({ t }: { t: T }) {
  const [phase, setPhase] = useState<"idle" | "loading" | "ready">(() =>
    isLocalLlmReady() ? "ready" : "idle"
  );
  const [progress, setProgress] = useState(0);
  const [failed, setFailed] = useState(false);
  // Se decide en el navegador, después de pintar: el servidor no conoce el equipo.
  const [modest, setModest] = useState(false);
  useEffect(() => setModest(looksModest()), []);

  async function activate() {
    setFailed(false);
    setPhase("loading");
    track("demo_activate", DEMO);
    const started = performance.now();
    try {
      await loadLocalLlm(setProgress);
      const seconds = String(Math.round((performance.now() - started) / 1000));
      track("demo_ready", { ...DEMO, seconds });
      setPhase("ready");
    } catch (e) {
      console.error(e);
      track("demo_error", DEMO);
      setPhase("idle");
      setFailed(true);
    }
  }

  if (phase === "ready")
    return (
      <p className="flex items-center gap-2 text-sm font-medium">
        <Sparkles className="size-4 text-primary" aria-hidden />
        {t.ai.ready}
      </p>
    );
  if (phase === "loading")
    return (
      <div className="flex flex-col gap-1 text-sm">
        <span>
          {t.ai.loading} {Math.round(progress)} %
        </span>
        <Progress value={progress} aria-label={t.ai.loading} />
      </div>
    );
  return (
    <div className="flex flex-col items-start gap-2 rounded-md border border-border p-3 text-sm">
      <p className="text-muted-foreground">{t.ai.rulesOnly}</p>
      <Button size="sm" onClick={activate} aria-describedby="crm-ai-note">
        {t.ai.activate}
      </Button>
      <p id="crm-ai-note" className="text-muted-foreground">
        {t.ai.activateNote} {modest && <strong className="font-medium">{t.ai.modestDevice}</strong>}
      </p>
      {failed && <p role="alert">{t.ai.error}</p>}
    </div>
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

/** Modo paciente: el celular y, a pedido, la ficha que vio la clínica (al costado en escritorio). */
function PatientView({
  phone,
  you,
  t,
  onStage,
}: {
  phone: ReactNode;
  you: Conversation | undefined;
  t: T;
  onStage: (s: Stage) => void;
}) {
  const { locale } = useI18n();
  const [showSheet, setShowSheet] = useState(false);
  return (
    <div className="flex flex-col items-center gap-4 lg:flex-row lg:items-start lg:justify-center lg:gap-8">
      {phone}
      <div className="flex w-full max-w-sm flex-col items-center gap-3 lg:items-start">
        <Button variant="outline" onClick={() => setShowSheet((s) => !s)} aria-expanded={showSheet}>
          {showSheet ? t.hideSheet : t.showSheet}
        </Button>
        {showSheet && you && (
          <div className="w-full rounded-lg border border-border bg-card p-4">
            <Sheet c={you} t={t} locale={locale} onStage={onStage} />
          </div>
        )}
      </div>
    </div>
  );
}

/** Quita una sola aparición: puede haber otra espera del mismo paciente en la cola. */
/** Un anuncio igual al anterior no cambia el estado y el lector de pantalla lo callaría. */
const fresh = (text: string) => (prev: string) => (prev === text ? `${text}\u00a0` : text);

const withoutOne = (ids: string[], id: string) => {
  const i = ids.indexOf(id);
  return i < 0 ? ids : [...ids.slice(0, i), ...ids.slice(i + 1)];
};

function Session({ mode, sound, t }: { mode: Mode; sound: boolean; t: T }) {
  const { locale } = useI18n();
  const clinic = CLINIC_NAME[locale];
  const [conversations, setConversations] = useState(() =>
    initialConversations(mode, t.you, locale)
  );
  const state = useRef(conversations);
  const [phone, setPhone] = useState<PhoneMessage[]>([]);
  const [typing, setTyping] = useState(false);
  const [selected, setSelected] = useState(mode === "executive" ? SCRIPTS[0].id : YOU);
  const [pending, setPending] = useState<Record<string, Outgoing>>({});
  const [live, setLive] = useState("");
  // Región aparte, siempre presente: un lector de pantalla no anuncia una región que aparece ya llena.
  const [liveSuggestion, setLiveSuggestion] = useState("");
  // Quien necesite más tiempo apaga el envío automático (WCAG 2.2.1).
  const [autoSend, setAutoSend] = useState(true);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const [tab, setTab] = useState<"patient" | "crm">("patient");
  const [news, setNews] = useState(false);
  const [thinking, setThinking] = useState<string[]>([]);
  const alive = useRef(true);
  // En ref: los temporizadores ya programados respetan si el visitante silenció después.
  const soundOn = useRef(sound);
  soundOn.current = sound;
  const ding = (kind: "phone" | "crm") => soundOn.current && playTone(kind);
  const firstSent = useRef(false);
  const steps = useRef<Record<string, number>>({});
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());

  const seconds = mode === "both" && autoSend ? COUNTDOWN_S : 0;
  const later = (ms: number, fn: () => void) => {
    const id = setTimeout(() => {
      timers.current.delete(id);
      fn();
    }, ms);
    timers.current.add(id);
  };
  // Al cambiar de modo la sesión se desmonta: nada pendiente (temporizadores, análisis) responde después.
  useEffect(() => {
    alive.current = true;
    const pendingTimers = timers.current;
    return () => {
      alive.current = false;
      for (const id of pendingTimers) clearTimeout(id);
    };
  }, []);
  const first = () => {
    if (firstSent.current) return;
    firstSent.current = true;
    track("demo_first_message", { ...DEMO, mode });
  };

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
      setLive(fresh(`${clinic}: ${reply.text}`));
      ding("phone");
    }
    const next = (steps.current[id] ?? 0) + 1;
    const text = id !== YOU && scriptText(id, next);
    if (text) {
      steps.current[id] = next;
      later(SCRIPT_NEXT_MS, () => sendPatient(id, text));
    }
  }

  /**
   * Si las reglas entendieron el mensaje, se responde al tiro y el modelo solo completa la ficha. Si no,
   * se espera al modelo (puede ser un reclamo, una consulta fuera de tema o una emergencia).
   */
  async function respond(c: Conversation) {
    const useModel = !c.guardrail && !greets(c) && isLocalLlmReady();
    const instant = !useModel || rulesHeard(c);
    if (instant) deliver(c.id, replyFor(c, new Date(), locale), c.guardrail === "emergency");
    // El celular "escribe" solo mientras de verdad se espera la respuesta.
    else if (c.id === YOU) setTyping(true);
    if (!useModel) return;
    const updated = await analyze(c);
    // Falló el modelo y nadie respondió: la plantilla.
    if (updated === null && !instant && alive.current)
      return deliver(c.id, replyFor(c, new Date(), locale), false);
    if (updated) afterModel(c, updated, instant);
  }

  function afterModel(c: Conversation, updated: Conversation, instant: boolean) {
    const reply = replyFor(updated, new Date(), locale);
    const emergency = updated.guardrail === "emergency";
    if (!instant) return deliver(c.id, reply, emergency);
    // Ya respondió la plantilla: una emergencia que vio el modelo se avisa igual, y un reclamo que
    // afinó cambia la sugerencia si todavía no se envió.
    if (emergency) return sendClinic(c.id, reply);
    if (updated.last?.intent !== c.last?.intent)
      setPending((p) => (p[c.id] ? { ...p, [c.id]: reply } : p));
  }

  /** Análisis del modelo en cola. `undefined` si ya no corresponde (otro mensaje, cambio de modo); `null` si falló. */
  async function analyze(c: Conversation): Promise<Conversation | null | undefined> {
    const forCount = patientCount(c);
    const stale = () => !alive.current || patientCount(find(c.id) ?? c) !== forCount;
    setThinking((ids) => [...ids, c.id]);
    try {
      // En cola: si el paciente ya escribió otra vez, solo se analiza el mensaje más reciente.
      const job = queue.current.then(() => (stale() ? null : analyzeWithModel(c.messages, locale)));
      queue.current = job.catch(() => undefined);
      const result = await job;
      if (!result || !alive.current) return undefined;
      const updated = dispatch({ type: "model", id: c.id, forCount, result }).find(
        (x) => x.id === c.id
      );
      // Si el paciente escribió otra vez, responde el análisis de ese mensaje.
      return updated && patientCount(updated) === forCount ? updated : undefined;
    } catch (e) {
      console.error(e);
      // Si ya llegó otro mensaje, la plantilla de este quedaría después de la respuesta al nuevo.
      return stale() ? undefined : null;
    } finally {
      // Quita solo esta espera: puede haber otra del mismo paciente en la cola.
      setThinking((ids) => withoutOne(ids, c.id));
    }
  }

  function deliver(id: string, reply: Outgoing, immediate: boolean) {
    if (id === YOU) setTyping(false);
    // Una emergencia se responde de inmediato, sin cuenta regresiva.
    if (immediate) return sendClinic(id, reply);
    if (id === YOU && mode === "patient") {
      setTyping(true);
      later(TYPING_MS, () => {
        setTyping(false);
        sendClinic(id, reply);
      });
      return;
    }
    setPending((p) => ({ ...p, [id]: reply }));
    setLiveSuggestion(
      fresh(seconds ? t.suggestion.announce.replace("{s}", String(seconds)) : t.suggestion.ready)
    );
    // En "ambos lados" la cuenta corre en la conversación del visitante: se muestra.
    if (id === YOU) setSelected(YOU);
  }

  function sendPatient(id: string, text: string) {
    if (!text.trim()) return;
    const prev = find(id);
    if (id === YOU) setPhone((p) => [...p, { from: "patient", text }]);
    // Un mensaje nuevo deja obsoleta la respuesta propuesta al anterior.
    setPending(({ [id]: _, ...rest }) => rest);
    const c = dispatch({ type: "patient", id, text, now: Date.now() }).find((x) => x.id === id);
    if (!c) return;
    const changes = sheetChanges(prev, c, t);
    setLive(
      fresh(
        `${t.announce.message.replace("{name}", c.contact.name ?? c.name).replace("{text}", c.messages.at(-1)?.text ?? "")}${changes ? `. ${t.announce.sheet.replace("{changes}", changes)}` : ""}`
      )
    );
    if (tab === "patient") setNews(true);
    // En el modo paciente el CRM no está a la vista: solo suena el celular.
    if (mode !== "patient") ding("crm");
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
  const suggestion: ReactNode =
    // La respuesta al tiro se muestra aunque el modelo siga completando la ficha.
    current && thinking.includes(current.id) && !outgoing ? (
      <p className="text-xs italic text-muted-foreground">{t.ai.thinking}</p>
    ) : (
      outgoing &&
      current && (
        <Suggestion
          key={`${current.id}-${current.messages.length}-${seconds}-${outgoing.text}`}
          text={outgoing.text}
          seconds={seconds}
          t={t}
          onSend={(text) => {
            first();
            sendClinic(current.id, { ...outgoing, text });
          }}
        />
      )
    );

  const phoneView = (
    <Phone
      clinic={clinic}
      messages={phone}
      typing={typing || (mode === "both" && !!pending[YOU])}
      onSend={(text) => {
        first();
        sendPatient(YOU, text);
      }}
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
      <p aria-live="polite" className="sr-only">
        {liveSuggestion}
      </p>
      {mode === "patient" && (
        <PatientView phone={phoneView} you={you} t={t} onStage={(s) => onStage(YOU, s)} />
      )}
      {mode === "executive" && crmView}
      {mode === "both" && (
        <>
          <div className="flex items-center gap-2">
            <Switch id="crm-auto-send" checked={autoSend} onCheckedChange={setAutoSend} />
            <Label htmlFor="crm-auto-send">
              {t.suggestion.autoSend.replace("{s}", String(COUNTDOWN_S))}
            </Label>
          </div>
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
