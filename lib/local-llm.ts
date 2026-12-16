// Modelo de lenguaje local compartido por las demos: LFM2-700M en WASM con wllama (llama.cpp).
// El texto no sale del navegador.
import type { Wllama, WllamaChatMessage } from "@wllama/wllama";

// Commit fijo, igual que los modelos de voz.
// shortcut: se descarga desde Hugging Face; copiar a almacenamiento propio antes de un lanzamiento masivo.
const MODEL =
  "https://huggingface.co/LiquidAI/LFM2-700M-GGUF/resolve/fd39e80d7a5ac61494ffff577e61bbbfddbd0d02/LFM2-700M-Q4_K_M.gguf";

let llm: Wllama | undefined;
let loading: Promise<void> | undefined;

async function load(onProgress: (percent: number) => void) {
  const { Wllama } = await import("@wllama/wllama");
  // shortcut: el binario WASM se baja de jsDelivr, como hace parakeet.js con el suyo; servirlo desde el sitio para no depender de terceros.
  const { default: wasm } = await import("@wllama/wllama/esm/wasm-from-cdn.js");
  const w = new Wllama(wasm);
  await w.loadModelFromUrl(MODEL, {
    n_ctx: 4096,
    // Solo CPU: es la ruta probada y la que funciona igual en todos los navegadores.
    n_gpu_layers: 0,
    n_threads: Math.min(4, Math.max(1, navigator.hardwareConcurrency - 1)),
    progressCallback: ({ loaded, total }) => onProgress((100 * loaded) / total),
  });
  llm = w;
}

/** Descarga y prepara el modelo una sola vez; si ya está cargando, espera esa misma carga. */
export function loadLocalLlm(onProgress: (percent: number) => void): Promise<void> {
  loading ??= load(onProgress).catch((e) => {
    loading = undefined;
    throw e;
  });
  return loading;
}

export const isLocalLlmReady = () => llm !== undefined;

// Una consulta a la vez: todas las demos comparten el mismo modelo.
let last: Promise<unknown> = Promise.resolve();

// La gramática generada desde el esquema obliga al modelo a devolver JSON válido con valores de la lista.
export function ask<T>(messages: WllamaChatMessage[], maxTokens: number, schema: object) {
  const job = async () => {
    if (!llm) throw new Error("local model not loaded");
    const res = await llm.createChatCompletion({
      messages,
      max_tokens: maxTokens,
      temperature: 0,
      cache_prompt: true,
      response_format: { type: "json_schema", json_schema: { name: "r", schema, strict: true } },
    });
    return JSON.parse(String(res.choices[0].message.content)) as T;
  };
  const next = last.then(job, job);
  last = next.catch(() => {});
  return next;
}

export const shot = (user: string, assistant: string): WllamaChatMessage[] => [
  { role: "user", content: user },
  { role: "assistant", content: assistant },
];

// shortcut: heurística sin medir (la memoria que informa Chromium, o una pantalla táctil sin puntero);
// ajustar el umbral cuando haya pruebas en teléfonos reales. Solo avisa, no bloquea.
export const looksModest = () =>
  ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 4 ||
  matchMedia("(pointer: coarse) and (hover: none)").matches;
