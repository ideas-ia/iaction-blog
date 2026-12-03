import { SectionHeader } from "@/components/section-header";
import type { Translations } from "@/lib/translations";

// Puntos en columnas (con cuatro, dos por fila). La usan «problemas» y «por qué un equipo chico».
export function ProblemsSection({ section }: { section: Translations["problems" | "team"] }) {
  return (
    <section className="border-t border-border py-20 lg:py-28">
      <div className="mx-auto max-w-6xl px-6">
        <SectionHeader label={section.label} title={section.title} />

        <div
          className={`reveal grid gap-x-12 gap-y-10 ${section.items.length === 4 ? "md:grid-cols-2" : "md:grid-cols-3"}`}
        >
          {section.items.map((problem) => (
            <div key={problem.title} className="border-t border-border pt-6">
              <h3 className="mb-2 font-display text-lg font-semibold text-foreground">
                {problem.title}
              </h3>
              <p className="leading-relaxed text-muted-foreground">{problem.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
