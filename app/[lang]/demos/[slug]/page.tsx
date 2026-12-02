import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CursorGlow } from "@/components/cursor-glow";
import { ExtractorDemo } from "@/components/extractor-demo";
import { ThemeLogo } from "@/components/theme-logo";
import { Button } from "@/components/ui/button";
import { siteConfig } from "@/lib/site";
import { type Locale, translations } from "@/lib/translations";
import { type DemoSlug, demos } from "../demos";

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
  const origin = siteConfig.url.replace("://www.", `://${slug}.`);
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

  if (slug === "extractor") {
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
              {t.extractor.badge}
            </span>
            <h1 className="text-4xl font-bold sm:text-5xl">{demo.title}</h1>
            <p className="max-w-2xl text-lg text-muted-foreground">{demo.description}</p>
          </header>
          <ExtractorDemo t={t.extractor} contactHref={request} />
          <section className="flex flex-col items-center gap-4 rounded-lg border border-border bg-card p-8 text-center">
            <h2 className="font-display text-2xl font-semibold">{t.extractor.ctaTitle}</h2>
            <p className="max-w-2xl text-muted-foreground">{t.extractor.ctaText}</p>
            <Button asChild size="lg">
              <a href={request}>{t.extractor.cta}</a>
            </Button>
          </section>
        </div>
      </main>
    );
  }

  return (
    <main className="ai-bg flex min-h-screen flex-col items-center justify-center gap-6 px-4 text-center">
      <CursorGlow />
      <span className="rounded-full border border-border px-3 py-1 text-sm text-muted-foreground">
        {t.demos.soon}
      </span>
      <h1 className="text-4xl font-bold sm:text-5xl">{demo.title}</h1>
      <p className="max-w-xl text-lg text-muted-foreground">{demo.description}</p>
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
