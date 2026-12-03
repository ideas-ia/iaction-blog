import type { MetadataRoute } from "next";
import { siteConfig } from "@/lib/site";
import { demoOrigin, demos } from "./[lang]/demos/demos";

// Las demos publicadas viven en su subdominio; su robots.txt apunta a este sitemap,
// que es lo que permite listar aquí URLs de otro host (cross-submit de sitemaps.org).
const liveDemos = Object.entries(demos)
  .filter(([, demo]) => "live" in demo)
  .map(([slug]) => demoOrigin(slug));

export default function sitemap(): MetadataRoute.Sitemap {
  return [siteConfig.url, ...liveDemos].flatMap((origin) => {
    const languages = { es: origin, en: `${origin}/en` };
    return Object.values(languages).map((url) => ({
      url,
      lastModified: new Date(),
      changeFrequency: "weekly" as const,
      priority: origin === siteConfig.url ? 1 : 0.8,
      alternates: { languages },
    }));
  });
}
