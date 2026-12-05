// Asistente privado de documentos, completo en el navegador: los modelos corren en WASM y la lógica
// del RAG (fragmentos, búsqueda, instrucciones y respuesta en A2UI) es el código Rust del piloto
// local compilado a WebAssembly (`./core`, generado con wasm-bindgen; no se edita a mano).
import type { Wllama } from "@wllama/wllama";
import type { WorkerIn, WorkerOut } from "@/components/speech-worker";
import initCore, {
  chunk_segments,
  chunk_text,
  compile_answer,
  prompt,
  search,
} from "./core/rag_core";
import { sentences, type Word } from "./text";

// Commits fijos, los mismos archivos que usa el piloto local.
// shortcut: se descargan desde Hugging Face; copiar a almacenamiento propio antes de un lanzamiento masivo.
const HF = "https://huggingface.co/LiquidAI";
const LLM = {
  url: `${HF}/LFM2-700M-GGUF/resolve/fd39e80d7a5ac61494ffff577e61bbbfddbd0d02/LFM2-700M-Q4_K_M.gguf`,
  bytes: 468_624_320,
};
const EMBEDDER = {
  url: `${HF}/LFM2.5-Embedding-350M-GGUF/resolve/a80de9c5b941d429104f0038292a0ef5a860e486/LFM2.5-Embedding-350M-Q4_K_M.gguf`,
  bytes: 229_311_232,
};
// Los mismos valores que el piloto local: prefijos de la ficha del modelo y umbral medido ahí.
const PREFIX = { query: "query: ", document: "document: " };
const MIN_SCORE = 0.15;
const MAX_OUTPUT_TOKENS = 700;

/** Modelos en uso, para mostrarlos en la página. */
export const MODELS = {
  llm: "LFM2-700M",
  embedder: "LFM2.5-Embedding-350M",
  asr: "Parakeet TDT 0.6B v3",
};

export type Doc = {
  id: number;
  title: string;
  kind: "text" | "audio";
  text: string;
  chunks: number;
};

/** Errores que la página sabe explicar en el idioma del visitante (`asistente.errors`). */
export type ErrorCode = "emptyDoc" | "noVoice" | "noDocs";
const fail = (code: ErrorCode) => new Error(code);

type Chunk = { doc: string; text: string; start: number | null; vector: number[] };

// shortcut: los documentos viven en memoria y se pierden al recargar; un demo no necesita más.
// Para conservarlos, SQLite compilado a WASM sobre OPFS.
const store: { doc: Doc; chunks: Chunk[] }[] = [];
let nextId = 1;
let llm: Wllama;
let embedder: Wllama;

async function load(model: { url: string }, params: object, onProgress: (loaded: number) => void) {
  const { Wllama } = await import("@wllama/wllama");
  // shortcut: el binario WASM se baja de jsDelivr; servirlo desde el sitio para no depender de terceros.
  const { default: wasm } = await import("@wllama/wllama/esm/wasm-from-cdn.js");
  const instance = new Wllama(wasm, { suppressNativeLog: true });
  await instance.loadModelFromUrl(model.url, {
    // Solo CPU: la ruta que funciona igual en todos los navegadores.
    n_gpu_layers: 0,
    n_threads: Math.min(4, Math.max(1, navigator.hardwareConcurrency - 1)),
    progressCallback: ({ loaded }) => onProgress(loaded),
    ...params,
  });
  return instance;
}

let ready: Promise<void> | undefined;

/** Descarga y prepara los modelos de lenguaje y de búsqueda; avisa el avance de 0 a 1. */
function init(onProgress: (done: number) => void) {
  const loaded = [0, 0];
  const report = (i: number) => (bytes: number) => {
    loaded[i] = bytes;
    onProgress((loaded[0] + loaded[1]) / (LLM.bytes + EMBEDDER.bytes));
  };
  ready ??= (async () => {
    await initCore();
    [llm, embedder] = await Promise.all([
      load(LLM, { n_ctx: 4096 }, report(0)),
      // Un modelo de embeddings lee el texto completo de una vez: el lote cubre todo su contexto (512).
      load(
        EMBEDDER,
        { embeddings: true, pooling_type: "cls", n_ctx: 512, n_batch: 512, n_ubatch: 512 },
        report(1)
      ),
    ]);
  })();
  // Si la descarga falla, el próximo intento parte de nuevo.
  ready.catch(() => {
    ready = undefined;
  });
  return ready;
}

async function embed(text: string, kind: keyof typeof PREFIX) {
  // wllama entrega el vector ya normalizado, como espera la búsqueda por similitud.
  const { data } = await embedder.createEmbedding({ input: PREFIX[kind] + text });
  return data[0].embedding as number[];
}

async function ingest(
  title: string,
  kind: Doc["kind"],
  text: string,
  chunks: { text: string; start: number | null }[]
) {
  if (!title.trim() || chunks.length === 0) throw fail("emptyDoc");
  const embedded: Chunk[] = [];
  for (const chunk of chunks) {
    embedded.push({ ...chunk, doc: title, vector: await embed(chunk.text, "document") });
  }
  store.unshift({
    doc: { id: nextId++, title: title.trim(), kind, text, chunks: chunks.length },
    chunks: embedded,
  });
}

// La transcripción usa el mismo worker del demo de speech (Parakeet en WASM). El modelo (208 MB)
// se descarga recién con la primera grabación o el primer dictado.
let asr: Promise<Worker> | undefined;

function loadAsr() {
  asr ??= new Promise<Worker>((resolve, reject) => {
    const worker = new Worker(new URL("../../components/speech-worker.ts", import.meta.url), {
      type: "module",
    });
    worker.onerror = (e) => reject(new Error(e.message));
    worker.onmessage = ({ data }: MessageEvent<WorkerOut>) => {
      if (data.type === "ready") resolve(worker);
      else if (data.type === "error") reject(new Error(data.message));
    };
    worker.postMessage({ type: "load" } satisfies WorkerIn);
  });
  asr.catch(() => {
    asr = undefined;
  });
  return asr;
}

async function words(pcm: Float32Array<ArrayBuffer>) {
  const worker = await loadAsr();
  return new Promise<Word[]>((resolve, reject) => {
    worker.onmessage = ({ data }: MessageEvent<WorkerOut>) => {
      if (data.type === "result") resolve(data.words);
      else if (data.type === "error") reject(new Error(data.message));
    };
    // shortcut: transcribe la grabación de una sola pasada, bien para unos minutos de audio. Para
    // grabaciones largas, cortar por silencios como hace el demo de speech.
    worker.postMessage({ type: "transcribe", pcm, embed: false } satisfies WorkerIn, [pcm.buffer]);
  });
}

export const assistant = {
  init,
  docs: () => store.map((entry) => entry.doc),
  addText: (title: string, text: string) =>
    ingest(title, "text", text, JSON.parse(chunk_text(text))),
  /** `pcm`: audio mono a 16 kHz. */
  async addAudio(title: string, pcm: Float32Array<ArrayBuffer>) {
    const segments = sentences(await words(pcm));
    if (segments.length === 0) throw fail("noVoice");
    const text = segments.map((s) => s.text).join(" ");
    await ingest(title, "audio", text, JSON.parse(chunk_segments(JSON.stringify(segments))));
  },
  /** Solo transcribe (el dictado de la pregunta); no guarda nada. */
  async transcribe(pcm: Float32Array<ArrayBuffer>) {
    const heard = await words(pcm);
    if (heard.length === 0) throw fail("noVoice");
    return heard.map((word) => word.text).join(" ");
  },
  remove(id: number) {
    const index = store.findIndex((entry) => entry.doc.id === id);
    if (index >= 0) store.splice(index, 1);
  },
  /** Devuelve los mensajes A2UI que dibujan la respuesta en la superficie `surface`. */
  async ask(question: string, lang: string, surface: string) {
    const started = performance.now();
    const chunks = store.flatMap((entry) => entry.chunks);
    if (chunks.length === 0) throw fail("noDocs");
    const query = await embed(question, "query");
    const found: [number, number][] = JSON.parse(
      search(
        query,
        chunks.flatMap((c) => c.vector),
        query.length,
        MIN_SCORE
      )
    );
    const hits = JSON.stringify(
      found.map(([i, score]) => ({
        doc: chunks[i].doc,
        start: chunks[i].start,
        text: chunks[i].text,
        score,
      }))
    );
    // Si nada se parece a la pregunta no se consulta al modelo, que la contestaría de memoria.
    let answer = JSON.stringify({ kind: "missing", answer: "" });
    if (found.length > 0) {
      const { messages, schema } = JSON.parse(prompt(question, hits, lang));
      const result = await llm.createChatCompletion({
        messages,
        max_tokens: MAX_OUTPUT_TOKENS,
        temperature: 0,
        // La gramática generada desde el esquema obliga al modelo a devolver el JSON esperado.
        response_format: {
          type: "json_schema",
          json_schema: { name: "answer", schema, strict: true },
        },
      });
      answer = String(result.choices[0].message.content);
    }
    const messages: unknown[] = JSON.parse(compile_answer(answer, question, hits, lang, surface));
    return { messages, ms: performance.now() - started };
  },
};
