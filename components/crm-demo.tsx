"use client";

import { TriangleAlert } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n-context";

export type Mode = "patient" | "executive" | "both";
const MODES: Mode[] = ["patient", "executive", "both"];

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
        <div className="flex flex-col items-center gap-4">
          <h2 className="font-display text-2xl font-semibold">{t.chooseMode}</h2>
          <div className="grid w-full gap-3 sm:grid-cols-3">
            {MODES.map((m) => (
              <Button
                key={m}
                variant="outline"
                className="flex h-auto flex-col items-start gap-1 whitespace-normal p-4 text-left"
                onClick={() => setMode(m)}
              >
                <span className="text-base font-semibold">{t.modes[m].title}</span>
                <span className="text-sm font-normal text-muted-foreground">{t.modes[m].text}</span>
              </Button>
            ))}
          </div>
        </div>
      ) : (
        <Button variant="ghost" className="self-start" onClick={() => setMode(null)}>
          {t.changeMode}
        </Button>
      )}
      <p className="text-center text-sm text-muted-foreground">{t.realVersion}</p>
    </section>
  );
}
