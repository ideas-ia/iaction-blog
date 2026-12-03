import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CursorGlow } from "@/components/cursor-glow";
import { SpeechDemo } from "@/components/speech-demo";
import { ThemeLogo } from "@/components/theme-logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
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
  // Placeholder: no indexar hasta que la demo exista.
  return demo ? { title: demo.title, description: demo.description, robots: { index: false } } : {};
}

export default async function DemoPage({ params }: PageProps<"/[lang]/demos/[slug]">) {
  const { lang, slug } = await params;
  const demo = demos[slug as DemoSlug]?.[lang as Locale];
  if (!demo) notFound();
  const t = translations[lang as Locale];
  const home = lang === "en" ? "/en" : "/es";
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
          <a href={`${lang === "en" ? "/en" : "/"}?demo=${slug}#contacto`}>{t.demos.request}</a>
        </Button>
        <Button asChild size="lg" variant="ghost">
          {/* "/es" y no "/": en el subdominio "/" es la propia demo; "/es" lleva al sitio principal. */}
          <a href={home}>{t.demos.back}</a>
        </Button>
      </div>
    </main>
  );
}
