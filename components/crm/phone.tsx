"use client";

import { Send, Stethoscope } from "lucide-react";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Translations } from "@/lib/translations";
import { cn } from "@/lib/utils";

export type PhoneMessage = { from: "patient" | "clinic"; text: string };

type Props = {
  clinic: string;
  messages: PhoneMessage[];
  typing: boolean;
  onSend: (text: string) => void;
  t: Translations["crm"];
};

/** Celular genérico del paciente. Muestra su propio texto tal como lo escribió, sin ofuscar. */
export function Phone({ clinic, messages, typing, onSend, t }: Props) {
  const [draft, setDraft] = useState("");
  const end = useRef<HTMLDivElement>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: baja al último mensaje cuando llega uno.
  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [messages.length, typing]);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!draft.trim()) return;
    onSend(draft);
    setDraft("");
  }

  return (
    <section
      aria-label={t.phone.label}
      className="mx-auto flex h-[min(42rem,calc(100svh-6rem))] w-full max-w-xs shrink-0 flex-col rounded-[2.5rem] border-2 border-foreground/30 bg-card p-3"
    >
      <span aria-hidden className="mx-auto mb-3 h-5 w-20 rounded-full bg-foreground/80" />
      <header className="flex items-center gap-2 border-b border-border px-1 pb-2">
        <span className="flex size-8 items-center justify-center rounded-full bg-muted">
          <Stethoscope className="size-4" aria-hidden />
        </span>
        <span className="flex flex-col leading-tight">
          <span className="text-sm font-semibold">{clinic}</span>
          <span className="text-xs text-muted-foreground">{t.phone.online}</span>
        </span>
      </header>
      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-1 py-3">
        {messages.map((m, i) => (
          <p
            // biome-ignore lint/suspicious/noArrayIndexKey: los mensajes solo se agregan al final.
            key={i}
            className={cn(
              "max-w-[85%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm",
              m.from === "patient"
                ? "self-end rounded-br-sm bg-primary text-primary-foreground"
                : "self-start rounded-bl-sm bg-muted"
            )}
          >
            {m.text}
          </p>
        ))}
        {typing && (
          <p className="self-start text-xs italic text-muted-foreground">
            {clinic} {t.phone.typing}
          </p>
        )}
        <div ref={end} />
      </div>
      <form onSubmit={submit} className="flex items-center gap-2 pt-2">
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={t.phone.placeholder}
          aria-label={t.phone.placeholder}
          maxLength={500}
          className="rounded-full"
        />
        <Button
          type="submit"
          size="icon"
          className="shrink-0 rounded-full"
          aria-label={t.phone.send}
        >
          <Send className="size-4" aria-hidden />
        </Button>
      </form>
    </section>
  );
}
