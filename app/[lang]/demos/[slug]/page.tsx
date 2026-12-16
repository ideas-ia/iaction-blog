import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { AsistenteDemo } from "@/components/asistente-demo";
import { CrmDemo } from "@/components/crm-demo";
import { CursorGlow } from "@/components/cursor-glow";
import { ExtractorDemo } from "@/components/extractor-demo";
import { SpeechDemo } from "@/components/speech-demo";
import { ThemeLogo } from "@/components/theme-logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { siteConfig } from "@/lib/site";
import { type Locale, translations } from "@/lib/translations";
import { type DemoSlug, demoOrigin, demos } from "../demos";

type WideTexts = { badge: string; ctaTitle: string; ctaText: string; cta: string };

export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(demos).map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/[lang]/demos/[slug]">): Promise<Metadata> {
  const { lang, slug } = await params;
  const demo = demos[slug as DemoSlug]?.[lang as Locale];
  // Placeholders sin indexar hasta que la demo exista.
  const live = "live" in (demos[slug as DemoSlug] ?? {});
  if (!demo) return {};
  // Las demos publicadas viven en su subdominio: extractor.iaction.cl (es) y extractor.iaction.cl/en.
  const origin = demoOrigin(slug);
  const alternates = live
    ? {
        canonical: lang === "en" ? `${origin}/en` : `${origin}/`,
        languages: { es: `${origin}/`, en: `${origin}/en` },
      }
    : undefined;
  return { title: demo.title, description: demo.description, robots: { index: live }, alternates };
}

export default async function DemoPage({ params }: PageProps<"/[lang]/demos/[slug]">) {
  const { lang, slug } = await params;
  const demo = demos[slug as DemoSlug]?.[lang as Locale];
  if (!demo) notFound();
  const t = translations[lang as Locale];
  // En el subdominio "/" y "/en" son la propia demo: "/es" redirige al sitio principal; en inglés, URL absoluta.
  const home = lang === "en" ? `${siteConfig.url}/en` : "/es";
  const request = `${lang === "en" ? "/en" : "/"}?demo=${slug}#contacto`;

  // Demos de página ancha: cada una con su insignia, su componente y su llamado a la acción.
  const wideDemos: Partial<Record<DemoSlug, { texts: WideTexts; demo: ReactNode }>> = {
    extractor: {
      texts: t.extractor,
      demo: <ExtractorDemo t={t.extractor} contactHref={request} />,
    },
    asistente: { texts: t.asistente, demo: <AsistenteDemo /> },
    crm: { texts: t.crm, demo: <CrmDemo /> },
  };
  const wide = wideDemos[slug as DemoSlug];

  if (wide) {
    return (
      <main className="ai-bg min-h-screen px-4 pb-12 sm:px-6 lg:pb-16">
        <CursorGlow />
        {/* Misma marca que el sitio principal: el logo lleva de vuelta a iaction. */}
        <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between">
          <a
            href={home}
            aria-label={t.demos.back}
            className="flex items-center gap-2 rounded-md focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <ThemeLogo size={32} />
            <span className="font-display text-lg font-bold text-foreground">iaction</span>
          </a>
          {lang === "en" ? (
            <a
              href="/"
              hrefLang="es"
              lang="es"
              className="text-sm text-muted-foreground hover:text-primary"
            >
              Español
            </a>
          ) : (
            <a
              href="/en"
              hrefLang="en"
              lang="en"
              className="text-sm text-muted-foreground hover:text-primary"
            >
              English
            </a>
          )}
        </nav>
        <div className="mx-auto mt-8 flex max-w-6xl flex-col gap-10 lg:mt-12">
          <header className="flex flex-col items-center gap-4 text-center">
            <span className="rounded-full border border-border px-3 py-1 text-sm text-muted-foreground">
              {wide.texts.badge}
            </span>
            <h1 className="text-4xl font-bold sm:text-5xl">{demo.title}</h1>
            <p className="max-w-2xl text-lg text-muted-foreground">{demo.description}</p>
          </header>
          {wide.demo}
          <p className="mx-auto max-w-2xl text-center text-sm text-muted-foreground">
            {t.demos.startingPoint}
          </p>
          <section className="flex flex-col items-center gap-4 rounded-lg border border-border bg-card p-8 text-center">
            <h2 className="font-display text-2xl font-semibold">{wide.texts.ctaTitle}</h2>
            <p className="max-w-2xl text-muted-foreground">{wide.texts.ctaText}</p>
            <Button asChild size="lg">
              <a href={request}>{wide.texts.cta}</a>
            </Button>
          </section>
        </div>
      </main>
    );
  }

  return (
    <main className="ai-bg flex min-h-screen flex-col items-center justify-center gap-6 px-4 py-12 text-center">
      <CursorGlow />
      <header className="flex w-full max-w-2xl items-center justify-between gap-3">
        <a
          href={home}
          aria-label={t.demos.home}
          className="flex items-center gap-2 rounded-md focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          <ThemeLogo size={32} />
          <span className="text-lg font-bold">iaction</span>
        </a>
        <div className="flex items-center gap-3">
          <Button asChild variant="outline" size="sm">
            {/* Misma demo en el otro idioma; el nombre va en ese idioma para quien lo busca. */}
            <a
              href={lang === "en" ? `/demos/${slug}` : `/en/demos/${slug}`}
              hrefLang={lang === "en" ? "es" : "en"}
              lang={lang === "en" ? "es" : "en"}
            >
              {t.demos.otherLanguage}
            </a>
          </Button>
          <ThemeToggle />
        </div>
      </header>
      <span className="rounded-full border border-border px-3 py-1 text-sm text-muted-foreground">
        {slug === "speech" ? t.speech.badge : t.demos.soon}
      </span>
      <h1 className="text-4xl font-bold sm:text-5xl">{demo.title}</h1>
      <p className="max-w-xl text-lg text-muted-foreground">{demo.description}</p>
      {slug === "speech" && <SpeechDemo />}
      <p className="max-w-xl text-sm text-muted-foreground">{t.demos.startingPoint}</p>
      <div className="flex flex-col items-center gap-3 sm:flex-row">
        <Button asChild size="lg">
          <a href={request}>{t.demos.request}</a>
        </Button>
        <Button asChild size="lg" variant="ghost">
          {/* "/es" y no "/": en el subdominio "/" es la propia demo; "/es" lleva al sitio principal. */}
          <a href={home}>{t.demos.back}</a>
        </Button>
      </div>
    </main>
  );
}
