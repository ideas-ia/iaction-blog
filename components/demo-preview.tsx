import { ArrowRight, Banknote, Calendar, Frown, Hash, Meh, Smile, SquareCheck } from "lucide-react";
import type { ReactNode } from "react";
import type { DemoSlug } from "@/app/[lang]/demos/demos";
import { cn } from "@/lib/utils";

// Miniaturas de cada demo para las cards del inicio. Dibujadas con los colores del tema: sin archivos
// de imagen, nítidas en cualquier pantalla y correctas en claro y oscuro. Sin texto traducible.

// Renglón de texto simulado.
const Bar = ({ className }: { className?: string }) => (
  <span className={cn("block h-1.5 rounded-full bg-muted-foreground/25", className)} />
);

const chip =
  "flex items-center gap-1.5 rounded-sm border border-border bg-card px-2 py-1 font-mono text-[10px] text-foreground";
const highlight = "h-3 rounded-xs border border-primary/60 bg-primary/15";

const WAVE = [30, 55, 80, 45, 95, 60, 35, 70, 50, 85, 40, 65, 30, 75, 45, 90, 55, 35, 60, 40, 70];

const previews: Record<DemoSlug, ReactNode> = {
  // Documento con campos detectados → datos extraídos (valores de muestra; el RUT es ficticio).
  extractor: (
    <div className="grid h-full grid-cols-[2fr_auto_3fr] items-center gap-3">
      <div className="flex h-full flex-col gap-1.5 rounded-sm border border-border bg-card p-2">
        <Bar className="w-1/2 bg-muted-foreground/50" />
        <Bar className="w-3/4" />
        <span className={cn(highlight, "w-2/3")} />
        <Bar />
        <Bar className="w-5/6" />
        <span className={cn(highlight, "mt-auto w-1/2 self-end")} />
      </div>
      <ArrowRight className="size-4 text-primary" />
      <div className="flex flex-col gap-1.5">
        <span className={chip}>
          <Hash className="size-3 text-primary" />
          12.345.678-5
        </span>
        <span className={chip}>
          <Calendar className="size-3 text-primary" />
          03-12-2026
        </span>
        <span className={chip}>
          <Banknote className="size-3 text-primary" />$ 1.250.000
        </span>
      </div>
    </div>
  ),
  // Onda de audio y frases con hablante, tiempo y sentimiento.
  speech: (
    <div className="flex h-full flex-col justify-between">
      <div className="flex h-8 items-center gap-1">
        {WAVE.map((height, i) => (
          <span
            // biome-ignore lint/suspicious/noArrayIndexKey: lista fija.
            key={i}
            className="w-1 rounded-full bg-primary/70"
            style={{ height: `${height}%` }}
          />
        ))}
      </div>
      {(
        [
          ["bg-primary", "0:00", "w-3/4", Meh, "text-muted-foreground"],
          ["bg-amber-500", "0:06", "w-1/2", Frown, "text-red-700 dark:text-red-400"],
          ["bg-primary", "0:12", "w-2/3", Smile, "text-emerald-700 dark:text-emerald-400"],
        ] as const
      ).map(([speaker, time, width, Mood, mood]) => (
        <div key={time} className="flex items-center gap-2">
          <span className={cn("size-2 shrink-0 rounded-full", speaker)} />
          <span className="font-mono text-[10px] text-muted-foreground">{time}</span>
          <span className="flex-1">
            <Bar className={width} />
          </span>
          <Mood className={cn("size-3.5", mood)} />
        </div>
      ))}
    </div>
  ),
  // Transcripción → acuerdos con responsable y fecha.
  reuniones: (
    <div className="grid h-full grid-cols-[2fr_auto_3fr] items-center gap-3">
      <div className="flex flex-col gap-1.5">
        <Bar className="w-5/6" />
        <Bar />
        <Bar className="w-2/3" />
        <Bar className="w-3/4" />
        <Bar />
        <Bar className="w-1/2" />
      </div>
      <ArrowRight className="size-4 text-primary" />
      <div className="flex flex-col gap-1.5">
        {(
          [
            ["w-3/4", "05-12"],
            ["w-1/2", "09-12"],
            ["w-2/3", "15-12"],
          ] as const
        ).map(([width, date]) => (
          <span key={date} className={chip}>
            <SquareCheck className="size-3 shrink-0 text-primary" />
            <span className="flex-1">
              <Bar className={width} />
            </span>
            <span className="size-3 shrink-0 rounded-full bg-primary/30" />
            <span className="text-muted-foreground">{date}</span>
          </span>
        ))}
      </div>
    </div>
  ),
};

export function DemoPreview({ slug }: { slug: DemoSlug }) {
  return (
    <div
      aria-hidden="true"
      className="mb-4 h-32 overflow-hidden rounded-md border border-border bg-background p-3"
    >
      {previews[slug]}
    </div>
  );
}
