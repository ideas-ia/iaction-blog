import { ArrowUpRight } from "lucide-react";
import { type DemoSlug, demos } from "@/app/[lang]/demos/demos";
import { DemoPreview } from "@/components/demo-preview";
import { SectionHeader } from "@/components/section-header";
import type { Locale, Translations } from "@/lib/translations";
import { cn } from "@/lib/utils";

export function DemosSection({ t, lang }: { t: Translations; lang: Locale }) {
  return (
    <section id="demos" className="border-t border-border py-20 lg:py-28">
      <div className="mx-auto max-w-6xl px-6">
        <SectionHeader label={t.demos.label} title={t.demos.title} subtitle={t.demos.subtitle} />
        <div className="reveal grid gap-6 md:grid-cols-3">
          {Object.entries(demos).map(([slug, { [lang]: demo, ...rest }]) => {
            const live = "live" in rest;
            const id = `demo-${slug}`;
            return (
              <a
                key={slug}
                // En producción el proxy redirige ambas rutas al subdominio de la demo (/ o /en).
                href={lang === "en" ? `/en/demos/${slug}` : `/demos/${slug}`}
                // Con lector de pantalla el enlace se anuncia por su título y luego su estado y descripción,
                // en vez de leer de corrido todo el contenido de la card.
                aria-labelledby={`${id}-title`}
                aria-describedby={`${id}-status ${id}-description`}
                className="group flex flex-col rounded-lg border border-border bg-card p-6 transition-colors hover:border-primary"
              >
                <DemoPreview slug={slug as DemoSlug} lang={lang} label={demo.preview} />
                <span
                  id={`${id}-status`}
                  className={cn(
                    "mb-4 w-fit rounded-full border px-2 py-0.5 text-xs",
                    live ? "border-primary text-primary" : "border-border text-muted-foreground"
                  )}
                >
                  {live ? t.demos.live : t.demos.soon}
                </span>
                <h3
                  id={`${id}-title`}
                  className="mb-2 flex items-start justify-between gap-2 font-display text-lg font-semibold text-foreground"
                >
                  {demo.title}
                  <ArrowUpRight className="h-5 w-5 shrink-0 text-muted-foreground transition-colors group-hover:text-primary" />
                </h3>
                <p id={`${id}-description`} className="leading-relaxed text-muted-foreground">
                  {demo.description}
                </p>
              </a>
            );
          })}
        </div>
      </div>
    </section>
  );
}
