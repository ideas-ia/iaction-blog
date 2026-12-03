/** @type {import('next').NextConfig} */
const securityHeaders = [
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  // Origin trial de WebMCP para https://www.iaction.cl (vence 2027-03-30; renovar en Chrome Origin Trials).
  {
    key: "Origin-Trial",
    value:
      "A/OaFwt0Gaom4IBw9IkOCNQdWxh0Qx+D/ccVh2GvGEhZuEO3raR//nBlLjS317kClmwE83iJPem87CeBiMfyAQAAAAB1eyJvcmlnaW4iOiJodHRwczovL3d3dy5pYWN0aW9uLmNsOjQ0MyIsImZlYXR1cmUiOiJXZWJNQ1AiLCJleHBpcnkiOjE4MDYzNjQ4MDAsImlzU3ViZG9tYWluIjp0cnVlLCJpc1RoaXJkUGFydHkiOnRydWV9",
  },
];

// Demo de speech: aislamiento cross-origin (hilos WASM) y micrófono, solo en su ruta.
const coep = { key: "Cross-Origin-Embedder-Policy", value: "require-corp" };
const speechHeaders = [
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  coep,
  { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=()" },
];

const nextConfig = {
  compress: true,
  poweredByHeader: false,
  // OCR en el navegador (demo extractor): OpenCV.js pide fs/path/crypto de Node y el worker de PaddleOCR.js
  // referencia el proxy de ONNX Runtime, que solo se usa con WASM multihilo (aquí corre en un hilo).
  turbopack: {
    resolveAlias: {
      fs: { browser: "./lib/extractor/empty.ts" },
      path: { browser: "./lib/extractor/empty.ts" },
      crypto: { browser: "./lib/extractor/empty.ts" },
      "ort.bundle.min.mjs": "./lib/extractor/empty.ts",
    },
  },
  experimental: {
    optimizePackageImports: ["lucide-react"],
  },
  images: {
    formats: ["image/avif", "image/webp"],
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      { source: "/demos/speech", headers: speechHeaders },
      { source: "/en/demos/speech", headers: speechHeaders },
      // speech.iaction.cl/ y /en (ver proxy.ts); también speech.localhost en local.
      { source: "/", has: [{ type: "host", value: "speech\\..*" }], headers: speechHeaders },
      { source: "/en", has: [{ type: "host", value: "speech\\..*" }], headers: speechHeaders },
      // Un worker lanzado desde una página aislada debe declarar COEP en su propio script.
      { source: "/_next/static/:path*", headers: [coep] },
    ];
  },
};

export default nextConfig;
