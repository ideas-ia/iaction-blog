import {
  ArrowRight,
  AudioLines,
  Banknote,
  Calendar,
  FileText,
  Frown,
  Hash,
  Meh,
  MessageSquare,
  Smile,
  SquareCheck,
  Tag,
} from "lucide-react";
import type { ReactNode } from "react";
import type { DemoSlug } from "@/app/[lang]/demos/demos";
import type { Locale } from "@/lib/translations";
import { cn } from "@/lib/utils";

// Miniaturas de cada demo para las cards del inicio. Dibujadas con los colores del tema: sin archivos
// de imagen, nítidas en cualquier pantalla y correctas en claro y oscuro. No llevan texto: lo que
// muestran lo dice la descripción de cada demo ("preview" en demos.ts), que es su nombre accesible.

// Renglón de texto simulado.
const Bar = ({ className }: { className?: string }) => (
  <span className={cn("block h-1.5 rounded-full bg-muted-foreground/25", className)} />
);

const chip =
  "flex items-center gap-1.5 rounded-sm border border-border bg-card px-2 py-1 font-mono text-[10px] text-foreground";
const highlight = "h-3 rounded-xs border border-primary/60 bg-primary/15";

const WAVE = [30, 55, 80, 45, 95, 60, 35, 70, 50, 85, 40, 65, 30, 75, 45, 90, 55, 35, 60, 40, 70];

// Valores de muestra con el formato de fecha y monto de cada idioma; el RUT es ficticio.
const SAMPLES = {
  es: { date: "03-12-2026", amount: "$ 1.250.000", due: ["05-12", "09-12", "15-12"] },
  en: { date: "Dec 3, 2026", amount: "$1,250,000", due: ["Dec 5", "Dec 9", "Dec 15"] },
} as const;
const DUE_WIDTHS = ["w-3/4", "w-1/2", "w-2/3"];

const previews = (sample: (typeof SAMPLES)[Locale]): Record<DemoSlug, ReactNode> => ({
  // Documento con campos detectados → datos extraídos.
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
          {sample.date}
        </span>
        <span className={chip}>
          <Banknote className="size-3 text-primary" />
          {sample.amount}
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
  // Pregunta → respuesta con las fuentes (un documento y una grabación) de donde salió.
  asistente: (
    <div className="flex h-full flex-col justify-between gap-2">
      <span className="w-1/2 self-end rounded-md rounded-br-none bg-primary/15 p-2">
        <Bar className="bg-primary/60" />
      </span>
      <div className="flex flex-col gap-1.5 rounded-sm border border-border bg-card p-2">
        <Bar className="w-5/6" />
        <Bar className="w-2/3" />
        <div className="mt-1 flex gap-1.5">
          <span className={chip}>
            <FileText className="size-3 text-primary" />
            <Bar className="w-8" />
          </span>
          <span className={chip}>
            <AudioLines className="size-3 text-primary" />
            <Bar className="w-6" />
            <span className="text-muted-foreground">0:42</span>
          </span>
        </div>
      </div>
    </div>
  ),
  // Chat de paciente → ficha con intención, RUT oculto y etapa del embudo.
  crm: (
    <div className="grid h-full grid-cols-[2fr_auto_3fr] items-center gap-3">
      <div className="flex h-full flex-col justify-center gap-1.5 rounded-lg border border-border bg-card p-2">
        <span className="w-3/4 rounded-md rounded-bl-none bg-muted p-1.5">
          <Bar />
        </span>
        <span className="w-2/3 self-end rounded-md rounded-br-none bg-primary/15 p-1.5">
          <Bar className="bg-primary/60" />
        </span>
        <span className="w-1/2 rounded-md rounded-bl-none bg-muted p-1.5">
          <Bar />
        </span>
      </div>
      <ArrowRight className="size-4 text-primary" />
      <div className="flex flex-col gap-1.5">
        <span className={chip}>
          <Tag className="size-3 text-primary" />
          <Bar className="w-10" />
        </span>
        <span className={chip}>
          <Hash className="size-3 text-primary" />
          ••.•••.678-5
        </span>
        <span className={chip}>
          <MessageSquare className="size-3 text-primary" />
          {[0, 1, 2, 3].map((step) => (
            <span
              key={step}
              className={cn(
                "h-1.5 flex-1 rounded-full",
                step < 3 ? "bg-primary/70" : "bg-muted-foreground/25"
              )}
            />
          ))}
        </span>
      </div>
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
        {sample.due.map((date, i) => (
          <span key={date} className={chip}>
            <SquareCheck className="size-3 shrink-0 text-primary" />
            <span className="flex-1">
              <Bar className={DUE_WIDTHS[i]} />
            </span>
            <span className="size-3 shrink-0 rounded-full bg-primary/30" />
            <span className="text-muted-foreground">{date}</span>
          </span>
        ))}
      </div>
    </div>
  ),
});

export function DemoPreview(props: { slug: DemoSlug; lang: Locale; label: string }) {
  return (
    <div
      // Una sola imagen con su descripción: el lector de pantalla no recorre las piezas del dibujo.
      role="img"
      aria-label={props.label}
      className="mb-4 h-32 overflow-hidden rounded-md border border-border bg-background p-3"
    >
      {previews(SAMPLES[props.lang])[props.slug]}
    </div>
  );
}
