import { type NextRequest, NextResponse } from "next/server";
import { demos } from "./app/[lang]/demos/demos";

const demoSlugs = Object.keys(demos);
type NextURL = NextRequest["nextUrl"];

// Subdominio de una demo: extractor.iaction.cl/ la muestra en español y /en en inglés; el resto
// (o con ?demo=…, botón "Solicitar demo") redirige al sitio principal quitando el subdominio.
function demoHost(url: NextURL, host: string, sub: string) {
  if ((url.pathname === "/" || url.pathname === "/en") && !url.search) {
    url.pathname = `/${url.pathname === "/en" ? "en" : "es"}/demos/${sub}`;
    return NextResponse.rewrite(url);
  }
  url.host = host.slice(sub.length + 1);
  return NextResponse.redirect(url);
}

// "/" sirve la versión en español (app/[lang] con lang=es) sin cambiar la URL; "/es" redirige a "/".
function mainSite(url: NextURL) {
  if (url.pathname.startsWith("/en")) return NextResponse.next();
  if (url.pathname.startsWith("/demos/")) {
    url.pathname = `/es${url.pathname}`;
    return NextResponse.rewrite(url);
  }
  // Las imágenes sociales viven en /es/*-image y no tienen equivalente sin prefijo.
  if (/^\/es\/(opengraph|twitter)-image/.test(url.pathname)) return NextResponse.next();
  if (url.pathname === "/") {
    url.pathname = "/es";
    return NextResponse.rewrite(url);
  }
  url.pathname = url.pathname.replace(/^\/es(?=\/|$)/, "") || "/";
  return NextResponse.redirect(url, 308);
}

export function proxy(request: NextRequest) {
  const url = request.nextUrl.clone();
  const host = request.headers.get("host") ?? "";
  const sub = host.split(".")[0];
  if (demoSlugs.includes(sub)) return demoHost(url, host, sub);
  // En producción /demos/extractor y /en/demos/extractor redirigen a extractor.iaction.cl(/en);
  // en local (sin "www.") se sirven directo para poder probar sin subdominios.
  const [, en, slug] = url.pathname.match(/^(\/en)?\/demos\/([^/]+)/) ?? [];
  if (host.startsWith("www.") && demoSlugs.includes(slug)) {
    url.host = host.replace(/^www\./, `${slug}.`);
    url.pathname = en ? "/en" : "/";
    return NextResponse.redirect(url);
  }
  return mainSite(url);
}

export const config = {
  matcher: ["/", "/en", "/en/demos/:path*", "/es", "/es/:path*", "/demos/:path*"],
};
