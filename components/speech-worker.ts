// Worker de transcripción local: Parakeet Redux (WASM) con parakeet.js. El audio nunca sale del navegador.
import { fromUrls } from "parakeet.js";

// Commit fijo: el repo del modelo ya eliminó archivos antes.
// shortcut: se descarga desde Hugging Face; copiar a almacenamiento propio antes de un lanzamiento masivo.
const BASE =
  "https://huggingface.co/Olicorne/parakeet-tdt-0.6b-v3-redux-onnx/resolve/b7761d02c85c0b990d4e7c188b622ed6a4469ae3";
const FILES = [
  "w2a8/encoder-model.w2a8.onnx",
  "int8/decoder_joint-model.int8.onnx",
  "vocab.txt",
] as const;

export type WorkerIn = { type: "load" } | { type: "transcribe"; pcm: Float32Array };
export type WorkerOut =
  | { type: "progress"; loaded: number; total: number }
  | { type: "ready" }
  | {
      type: "result";
      text: string;
      words: { text: string; end: number }[];
      ms: number;
    }
  | { type: "error"; message: string };

const send = (msg: WorkerOut) => self.postMessage(msg);

let loaded = 0;
let total = 0;

// Descarga con progreso y guarda en Cache Storage: las URLs de Hugging Face redirigen a enlaces
// firmados que la caché HTTP no reutiliza, así que sin esto cada visita bajaría los 208 MB.
async function cachedBlobUrl(url: string) {
  const cache = await caches.open("speech-model-v1").catch(() => null);
  let blob = await (await cache?.match(url))?.blob();
  if (!blob) {
    const res = await fetch(url);
    if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);
    total += Number(res.headers.get("content-length")) || 0;
    const chunks: Uint8Array<ArrayBuffer>[] = [];
    const reader = res.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      loaded += value.length;
      send({ type: "progress", loaded, total });
    }
    blob = new Blob(chunks);
    // Sin cuota (p. ej. modo privado) el demo funciona igual, solo vuelve a descargar.
    await cache?.put(url, new Response(blob)).catch(() => {});
  }
  return URL.createObjectURL(blob);
}

let model: Awaited<ReturnType<typeof fromUrls>> | undefined;

async function load() {
  const [encoderUrl, decoderUrl, tokenizerUrl] = await Promise.all(
    FILES.map((f) => cachedBlobUrl(`${BASE}/${f}`))
  );
  model = await fromUrls({
    encoderUrl,
    decoderUrl,
    tokenizerUrl,
    preprocessorBackend: "js",
    // El encoder de 2 bits solo corre en CPU/WASM.
    backend: "wasm",
    // Medido: 4 hilos rinden casi igual que 12 y dejan núcleos libres para la interfaz.
    // Sin aislamiento cross-origin (COOP/COEP) no hay hilos.
    cpuThreads: self.crossOriginIsolated
      ? Math.min(4, Math.max(1, navigator.hardwareConcurrency - 1))
      : 1,
  });
  // La primera inferencia es varias veces más lenta: se paga aquí y no cuando el visitante habla.
  await model.transcribe(new Float32Array(16000 * 2), 16000);
  send({ type: "ready" });
}

self.onmessage = async ({ data }: MessageEvent<WorkerIn>) => {
  try {
    if (data.type === "load") return await load();
    if (!model) throw new Error("model not loaded");
    const t0 = performance.now();
    const res = await model.transcribe(data.pcm, 16000, { returnTimestamps: true });
    send({
      type: "result",
      text: res.utterance_text,
      words: res.words.map((w) => ({ text: w.text, end: w.end_time })),
      ms: performance.now() - t0,
    });
  } catch (e) {
    send({ type: "error", message: e instanceof Error ? e.message : String(e) });
  }
};
