"use client";

import { ShieldCheck, Sparkles } from "lucide-react";
import type { ReactNode } from "react";
import { EXAMS, type Locale } from "@/lib/crm/clinic";
import { type Conversation, type Source, STAGES, type Stage } from "@/lib/crm/state";
import type { Translations } from "@/lib/translations";
import { cn } from "@/lib/utils";

type T = Translations["crm"];

const tagTone = (c: Conversation) =>
  c.guardrail
    ? "border-amber-500/40 bg-amber-500/10 text-amber-900 dark:text-amber-200"
    : c.urgency.value === "high" || c.intent?.value === "complaint"
      ? "border-red-500/40 bg-red-500/10 text-red-800 dark:text-red-300"
      : "border-border bg-muted text-muted-foreground";

function Tag({ c, t }: { c: Conversation; t: T }) {
  if (!c.intent && !c.guardrail) return null;
  const label =
    c.guardrail === "injection" ? t.guardrails.injection : t.intents[c.intent?.value ?? "offTopic"];
  const urgent = c.urgency.value === "high" ? ` · ${t.fields.urgency} ${t.urgency.high}` : "";
  return (
    <span className={cn("rounded-sm border px-1.5 py-0.5 text-[11px]", tagTone(c))}>
      {label + urgent}
    </span>
  );
}

function SourceBadge({ source, refined, t }: { source: Source; refined: boolean; t: T }) {
  return (
    <span
      className={cn(
        "ml-1 inline-flex items-center gap-0.5 rounded-sm px-1 text-[10px]",
        source === "ai" ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground"
      )}
    >
      {source === "ai" && <Sparkles className="size-2.5" aria-hidden />}
      {refined ? t.source.refined : t.source[source]}
    </span>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm">{children}</dd>
    </div>
  );
}

export function Sheet(props: {
  c: Conversation;
  t: T;
  locale: Locale;
  onStage: (s: Stage) => void;
}) {
  const { c, t, locale } = props;
  const none = <span className="text-muted-foreground">{t.none}</span>;
  const refined = (f: Conversation["refined"][number]) => c.refined.includes(f);
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold">{t.sheet}</h3>
      {c.guardrail && (
        <p className="flex items-start gap-1 rounded-sm border border-amber-500/40 bg-amber-500/10 p-1.5 text-xs text-amber-900 dark:text-amber-200">
          <ShieldCheck className="mt-0.5 size-3 shrink-0" aria-hidden />
          {t.guardrails[c.guardrail]}
        </p>
      )}
      <dl className="flex flex-col gap-2">
        <Field label={t.fields.name}>{c.contact.name ?? none}</Field>
        <Field label={t.fields.rut}>
          {c.contact.rut ? (
            <>
              <span className="font-mono">{c.contact.rut.masked}</span>{" "}
              <span
                className={cn(
                  "text-xs",
                  c.contact.rut.valid
                    ? "text-emerald-700 dark:text-emerald-400"
                    : "text-red-700 dark:text-red-400"
                )}
              >
                {c.contact.rut.valid ? `✓ ${t.valid}` : t.invalid}
              </span>
            </>
          ) : (
            none
          )}
        </Field>
        <Field label={t.fields.phone}>
          {c.contact.phone ? <span className="font-mono">{c.contact.phone.masked}</span> : none}
        </Field>
        <Field label={t.fields.email}>
          {c.contact.email ? <span className="font-mono">{c.contact.email.masked}</span> : none}
        </Field>
        <Field label={t.fields.intent}>
          {c.intent ? (
            <>
              {t.intents[c.intent.value]}
              <SourceBadge source={c.intent.source} refined={refined("intent")} t={t} />
            </>
          ) : (
            none
          )}
        </Field>
        <Field label={t.fields.urgency}>
          {t.urgency[c.urgency.value]}
          <SourceBadge source={c.urgency.source} refined={refined("urgency")} t={t} />
        </Field>
        <Field label={t.fields.sentiment}>
          {c.sentiment ? (
            <>
              {t.sentiment[c.sentiment.value]}
              <SourceBadge source={c.sentiment.source} refined={refined("sentiment")} t={t} />
            </>
          ) : (
            none
          )}
        </Field>
        <Field label={t.fields.exams}>
          {c.exams.value.length ? (
            <>
              {c.exams.value.map((id) => EXAMS[id].name[locale]).join(", ")}
              <SourceBadge source={c.exams.source} refined={refined("exams")} t={t} />
            </>
          ) : (
            none
          )}
        </Field>
        <Field label={t.fields.summary}>{c.summary ?? none}</Field>
      </dl>
      <label className="flex flex-col gap-1 text-xs text-muted-foreground">
        {t.fields.stage}
        <select
          value={c.stage}
          onChange={(e) => props.onStage(e.target.value as Stage)}
          className="rounded-md border border-input bg-background px-2 py-1 text-sm text-foreground"
        >
          {STAGES.map((s) => (
            <option key={s} value={s}>
              {t.stages[s]}
            </option>
          ))}
        </select>
      </label>
      <p className="text-[11px] text-muted-foreground">{t.maskedNote}</p>
    </div>
  );
}

type Props = {
  conversations: Conversation[];
  selected: string;
  onSelect: (id: string) => void;
  onStage: (id: string, s: Stage) => void;
  suggestion: ReactNode;
  t: T;
  locale: Locale;
};

/** CRM con distribución de chat de escritorio: lista, conversación, ficha y embudo. */
export function CrmPanel({
  conversations,
  selected,
  onSelect,
  onStage,
  suggestion,
  t,
  locale,
}: Props) {
  const current = conversations.find((c) => c.id === selected) ?? conversations[0];
  return (
    <section aria-label={t.crm} className="overflow-hidden rounded-lg border border-border bg-card">
      <div className="grid grid-cols-1 md:grid-cols-[11rem_minmax(0,1fr)_14rem]">
        <nav aria-label={t.chats} className="border-b border-border md:border-r md:border-b-0">
          <h3 className="px-3 pt-2 text-xs font-semibold text-muted-foreground">{t.chats}</h3>
          <ul>
            {conversations.map((c) => {
              const last = c.messages.at(-1);
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    aria-current={c.id === current?.id}
                    onClick={() => onSelect(c.id)}
                    className={cn(
                      "flex w-full flex-col items-start gap-1 border-b border-border px-3 py-2 text-left hover:bg-muted/60 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring",
                      c.id === current?.id && "bg-muted"
                    )}
                  >
                    <span className="flex w-full items-center gap-1 text-sm font-medium">
                      <span className="flex-1 truncate">{c.contact.name ?? c.name}</span>
                      {c.unread && <span className="size-2 rounded-full bg-primary" aria-hidden />}
                    </span>
                    <span className="w-full truncate text-xs text-muted-foreground">
                      {last?.text ?? t.empty}
                    </span>
                    <Tag c={c} t={t} />
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="flex min-h-80 flex-col gap-2 p-3">
          <h3 className="text-xs font-semibold text-muted-foreground">{t.conversation}</h3>
          {current?.messages.length ? (
            current.messages.map((m, i) => (
              <p
                // biome-ignore lint/suspicious/noArrayIndexKey: los mensajes solo se agregan al final.
                key={i}
                className={cn(
                  "max-w-[85%] whitespace-pre-wrap rounded-lg px-3 py-2 text-sm",
                  m.from === "patient" ? "self-start bg-muted" : "self-end bg-primary/15"
                )}
              >
                {m.text}
              </p>
            ))
          ) : (
            <p className="text-sm text-muted-foreground">{t.empty}</p>
          )}
          <div className="mt-auto">{suggestion}</div>
        </div>
        <aside className="border-t border-border p-3 md:border-t-0 md:border-l">
          {current && (
            <Sheet c={current} t={t} locale={locale} onStage={(s) => onStage(current.id, s)} />
          )}
        </aside>
      </div>
      <Funnel conversations={conversations} t={t} />
    </section>
  );
}

export function Funnel({ conversations, t }: { conversations: Conversation[]; t: T }) {
  return (
    <div className="flex flex-wrap items-center gap-2 border-t border-border px-3 py-2 text-xs">
      <span className="text-muted-foreground">{t.funnel}:</span>
      {STAGES.map((s) => (
        <span
          key={s}
          className={cn(
            "rounded-sm border border-border px-1.5 py-0.5",
            s === "booked" &&
              "border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
          )}
        >
          {t.stages[s]} {conversations.filter((c) => c.stage === s).length}
        </span>
      ))}
    </div>
  );
}
