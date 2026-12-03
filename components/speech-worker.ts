// Worker de transcripción local: Parakeet Redux (WASM) con parakeet.js. El audio nunca sale del navegador.
import * as ort from "onnxruntime-web";
import { fromUrls, JsPreprocessor } from "parakeet.js";

// Commits fijos: el repo del modelo de transcripción ya eliminó archivos antes.
// shortcut: se descargan desde Hugging Face; copiar a almacenamiento propio antes de un lanzamiento masivo.
const ASR =
  "https://huggingface.co/Olicorne/parakeet-tdt-0.6b-v3-redux-onnx/resolve/b7761d02c85c0b990d4e7c188b622ed6a4469ae3";
const ASR_FILES = [
  "w2a8/encoder-model.w2a8.onnx",
  "int8/decoder_joint-model.int8.onnx",
  "vocab.txt",
] as const;
// Huella de voz para distinguir hablantes: TitaNet small de NVIDIA (40 MB), exportado por sherpa-onnx.
const SPEAKER =
  "https://huggingface.co/csukuangfj/speaker-embedding-models/resolve/a8055d6daef723a6a4ecf4de233708575bf4994f/nemo_en_titanet_small.onnx";
const SPEAKER_MELS = 80;

export type WorkerIn =
  | { type: "load" }
  | { type: "speaker" }
  | { type: "transcribe"; pcm: Float32Array; embed: boolean };
export type WorkerOut =
  | { type: "progress"; loaded: number; total: number }
  | { type: "ready" }
  | { type: "speakerReady" }
  | {
      type: "result";
      text: string;
      words: { text: string; start: number; end: number }[];
      ms: number;
      embedding?: Float32Array;
    }
  | { type: "error"; message: string };

const send = (msg: WorkerOut) => self.postMessage(msg);

let loaded = 0;
let total = 0;

// Descarga con progreso y guarda en Cache Storage: las URLs de Hugging Face redirigen a enlaces
// firmados que la caché HTTP no reutiliza, así que sin esto cada visita bajaría los modelos de nuevo.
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
let speaker: ort.InferenceSession | undefined;
// TitaNet usa el mismo preprocesador mel de NeMo que Parakeet, con 80 bandas.
const speakerMel = new JsPreprocessor({ nMels: SPEAKER_MELS });

async function load() {
  loaded = total = 0;
  const [encoderUrl, decoderUrl, tokenizerUrl] = await Promise.all(
    ASR_FILES.map((f) => cachedBlobUrl(`${ASR}/${f}`))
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

// Se carga después del modelo de transcripción: reutiliza el runtime WASM que ese ya configuró.
async function loadSpeaker() {
  loaded = total = 0;
  speaker ??= await ort.InferenceSession.create(await cachedBlobUrl(SPEAKER), {
    executionProviders: ["wasm"],
  });
  send({ type: "speakerReady" });
}

async function embed(pcm: Float32Array) {
  if (!speaker) return undefined;
  const { features, length } = speakerMel.process(pcm);
  const out = await speaker.run({
    audio_signal: new ort.Tensor("float32", features, [
      1,
      SPEAKER_MELS,
      features.length / SPEAKER_MELS,
    ]),
    length: new ort.Tensor("int64", BigInt64Array.from([BigInt(length)]), [1]),
  });
  return out.embs.data as Float32Array;
}

self.onmessage = async ({ data }: MessageEvent<WorkerIn>) => {
  try {
    if (data.type === "load") return await load();
    if (data.type === "speaker") return await loadSpeaker();
    if (!model) throw new Error("model not loaded");
    const t0 = performance.now();
    const res = await model.transcribe(data.pcm, 16000, { returnTimestamps: true });
    send({
      type: "result",
      text: res.utterance_text,
      words: res.words.map((w) => ({ text: w.text, start: w.start_time, end: w.end_time })),
      ms: performance.now() - t0,
      embedding: data.embed ? await embed(data.pcm) : undefined,
    });
  } catch (e) {
    send({ type: "error", message: e instanceof Error ? e.message : String(e) });
  }
};
