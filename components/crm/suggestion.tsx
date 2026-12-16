"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { Translations } from "@/lib/translations";

type Props = {
  text: string;
  /** Segundos antes de enviarse sola; 0 la deja esperando al ejecutivo. */
  seconds: number;
  onSend: (text: string) => void;
  t: Translations["crm"];
};

/** Respuesta propuesta: se envía sola tras la cuenta, salvo que el visitante la envíe, edite o pause. */
export function Suggestion({ text: initial, seconds, onSend, t }: Props) {
  const s = t.suggestion;
  const [text, setText] = useState(initial);
  const [left, setLeft] = useState(seconds);
  const [paused, setPaused] = useState(false);
  const [editing, setEditing] = useState(false);
  const counting = seconds > 0 && !paused && !editing;

  // Un tick por segundo; al desmontarse (enviada, otra conversación, cambio de modo) se limpia.
  // biome-ignore lint/correctness/useExhaustiveDependencies: onSend cambia en cada render del padre.
  useEffect(() => {
    if (!counting) return;
    if (left <= 0) {
      onSend(text);
      return;
    }
    const id = setTimeout(() => setLeft((l) => l - 1), 1000);
    return () => clearTimeout(id);
  }, [counting, left]);

  const send = () => text.trim() && onSend(text);
  const status = !seconds ? "" : counting ? s.countdown.replace("{s}", String(left)) : s.paused;

  return (
    <div className="flex flex-col gap-2 rounded-md border border-dashed border-foreground/30 p-2">
      {/* Se anuncia una sola vez al aparecer, no en cada segundo. */}
      <p role="status" className="sr-only">
        {seconds ? s.announce.replace("{s}", String(seconds)) : s.ready}
      </p>
      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>{s.title}</span>
        {status && <span aria-hidden>{status}</span>}
      </div>
      {seconds > 0 && (
        <div aria-hidden className="h-1 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full bg-primary motion-safe:transition-[width] motion-safe:duration-1000 motion-safe:ease-linear"
            style={{ width: `${(100 * left) / seconds}%` }}
          />
        </div>
      )}
      {editing ? (
        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          aria-label={s.title}
          rows={4}
          autoFocus
        />
      ) : (
        <p className="whitespace-pre-wrap text-sm">{text}</p>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        {counting && (
          <Button size="sm" variant="ghost" onClick={() => setPaused(true)}>
            {s.pause}
          </Button>
        )}
        {!editing && (
          <Button size="sm" variant="outline" onClick={() => setEditing(true)}>
            {s.edit}
          </Button>
        )}
        <Button size="sm" onClick={send}>
          {counting ? s.sendNow : s.send}
        </Button>
      </div>
    </div>
  );
}
