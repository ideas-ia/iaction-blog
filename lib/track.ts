declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

// Evento de conversión para la analítica cargada en app/[lang]/layout.tsx. Con GA4 directo existe gtag();
// con GTM el evento va al dataLayer y el contenedor necesita un activador de evento personalizado.
// Sin analítica configurada (local) no hace nada.
export function track(event: string, params: Record<string, string> = {}) {
  if (window.gtag) window.gtag("event", event, params);
  else window.dataLayer?.push({ event, ...params });
}
