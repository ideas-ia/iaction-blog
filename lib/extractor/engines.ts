// Los tres motores de OCR. Cada uno se importa (código + modelo) recién la primera vez que se usa;
// después queda en memoria y los modelos en la caché del navegador.

export type EngineId = "tesseract" | "paddle" | "granite";

export type Callbacks = {
  /** 0–1 durante la descarga del modelo; null cuando el avance no se conoce. */
  onProgress: (p: number | null) => void;
  /** Texto parcial mientras se genera (solo Granite, que es lento). */
  onPartial?: (text: string) => void;
};

/** Texto leído y su ubicación, tal como la entrega cada modelo (fracciones 0–1 del ancho y alto). */
export type Box = { text: string; x: number; y: number; w: number; h: number };
export type Reading = { text: string; boxes: Box[] };

type Runner = (image: Blob, cb: Callbacks) => Promise<Reading>;

const loaded: Partial<Record<EngineId, Promise<Runner>>> = {};

async function size(image: Blob) {
  const bitmap = await createImageBitmap(image);
  const s = { w: bitmap.width, h: bitmap.height };
  bitmap.close();
  return s;
}

async function loadTesseract(cb: Callbacks): Promise<Runner> {
  const { createWorker } = await import("tesseract.js");
  // Worker propio de Tesseract; descarga core WASM + spa.traineddata desde jsDelivr.
  const worker = await createWorker("spa", 1, {
    logger: (m) => {
      if (m.status.startsWith("loading")) cb.onProgress(m.progress);
    },
  });
  return async (image) => {
    const [{ data }, { w, h }] = await Promise.all([
      worker.recognize(image, {}, { blocks: true }),
      size(image),
    ]);
    // Renglones y palabras: así un valor corto ("004512") apunta a su palabra y uno largo a su renglón.
    const boxes = (data.blocks ?? [])
      .flatMap((b) => b.paragraphs.flatMap((p) => p.lines.flatMap((l) => [l, ...l.words])))
      .map(({ text, bbox }) => ({
        text,
        x: bbox.x0 / w,
        y: bbox.y0 / h,
        w: (bbox.x1 - bbox.x0) / w,
        h: (bbox.y1 - bbox.y0) / h,
      }));
    return { text: data.text, boxes };
  };
}

// Copia de los modelos oficiales en public/modelos: el CDN de Baidu tarda ~20 s por archivo fuera de Asia.
const paddleModel = (name: string) => ({
  url: `${location.origin}/modelos/${name}_onnx_infer.tar`,
});

async function loadPaddle(): Promise<Runner> {
  const { PaddleOCR } = await import("@paddleocr/paddleocr-js");
  const ocr = await PaddleOCR.create({
    // tiny (~6 MB) y no small (~31 MB): tiny cubre español y pesa la quinta parte.
    textDetectionModelName: "PP-OCRv6_tiny_det",
    textDetectionModelAsset: paddleModel("PP-OCRv6_tiny_det"),
    textRecognitionModelName: "PP-OCRv6_tiny_rec",
    textRecognitionModelAsset: paddleModel("PP-OCRv6_tiny_rec"),
    worker: true,
    // Misma versión de ONNX Runtime que trae empaquetada el worker del SDK.
    ortOptions: {
      backend: "auto",
      wasmPaths: "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.24.3/dist/",
    },
  });
  return async (image) => {
    const [[result], { w, h }] = await Promise.all([ocr.predict(image), size(image)]);
    const boxes = result.items.map((b: PaddleBox) => {
      const xs = b.poly.map((p) => p[0]);
      const ys = b.poly.map((p) => p[1]);
      const x = Math.min(...xs);
      const y = Math.min(...ys);
      return {
        text: b.text,
        x: x / w,
        y: y / h,
        w: (Math.max(...xs) - x) / w,
        h: (Math.max(...ys) - y) / h,
      };
    });
    return { text: toLines(result.items), boxes };
  };
}

// Granite corre en su propio Worker (ver granite.worker.ts).
let granite: { worker: Worker; ready: boolean; fail?: (e: Error) => void } | undefined;

export class Cancelled extends Error {}

function loadGranite(cb: Callbacks): Promise<Runner> {
  const worker = new Worker(new URL("./granite.worker.ts", import.meta.url), { type: "module" });
  const g: NonNullable<typeof granite> = { worker, ready: false };
  granite = g;
  worker.onerror = (e) => g.fail?.(new Error(e.message));
  const call = (msg: object, cb: Callbacks) =>
    new Promise<string>((resolve, reject) => {
      g.fail = reject;
      worker.onmessage = ({ data }) => {
        if (data.type === "progress") cb.onProgress(data.p);
        else if (data.type === "partial") cb.onPartial?.(docTagsToText(data.raw));
        else if (data.type === "error") reject(new Error(data.message));
        else resolve(data.raw ?? "");
      };
      worker.postMessage(msg);
    });
  return call({ type: "load" }, cb).then(() => {
    g.ready = true;
    return async (image, cb) => {
      const raw = await call({ type: "run", image }, cb);
      return { text: docTagsToText(raw), boxes: docTagsBoxes(raw) };
    };
  });
}

/** Detiene a Granite: corta la generación en curso o, si aún descarga, descarta el Worker. Los otros motores terminan solos en segundos. */
export function cancelGranite() {
  if (!granite) return;
  if (granite.ready) return granite.worker.postMessage({ type: "interrupt" });
  granite.worker.terminate();
  granite.fail?.(new Cancelled());
  granite = undefined;
}

export async function runEngine(id: EngineId, image: Blob, cb: Callbacks): Promise<Reading> {
  const loaders = { tesseract: loadTesseract, paddle: loadPaddle, granite: loadGranite };
  loaded[id] ??= loaders[id](cb).catch((e) => {
    delete loaded[id]; // permite reintentar si falló la descarga
    throw e;
  });
  const run = await loaded[id];
  cb.onProgress(null);
  return run(image, cb);
}

export const isLoaded = (id: EngineId) => id in loaded;

export async function hasWebGPU(): Promise<boolean> {
  const gpu = (navigator as Navigator & { gpu?: { requestAdapter(): Promise<unknown> } }).gpu;
  return !!(await gpu?.requestAdapter().catch(() => null));
}

// PaddleOCR entrega cajas sueltas: las agrupa en renglones por altura para que las reglas lean "NETO $ 45.000".
type PaddleBox = { poly: [number, number][]; text: string };
export function toLines(items: PaddleBox[]): string {
  const boxes = items.map((b) => {
    const ys = b.poly.map((p) => p[1]);
    return {
      text: b.text,
      x: Math.min(...b.poly.map((p) => p[0])),
      top: Math.min(...ys),
      bottom: Math.max(...ys),
    };
  });
  boxes.sort((a, b) => a.top + a.bottom - (b.top + b.bottom));
  const rows: (typeof boxes)[] = [];
  for (const b of boxes) {
    const row = rows.at(-1);
    const mid = (b.top + b.bottom) / 2;
    if (row && mid > row[0].top && mid < row[0].bottom) row.push(b);
    else rows.push([b]);
  }
  return rows
    .map((r) =>
      r
        .sort((a, b) => a.x - b.x)
        .map((b) => b.text)
        .join("  ")
    )
    .join("\n");
}

// DocTags de Granite → texto plano: celdas de tabla separadas por " | ", sin coordenadas.
export function docTagsToText(s: string): string {
  return s
    .replace(/<loc_\d+>/g, "")
    .replace(/<(fcel|ecel|ched|rhed|srow|lcel|ucel|xcel)>/g, " | ")
    .replace(/<nl>|<\/[a-z_]+>/g, "\n")
    .replace(/<[^>]+>/g, "")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .join("\n");
}

// Cada elemento de DocTags trae su ubicación como <loc_x1><loc_y1><loc_x2><loc_y2> en una grilla de 0 a 500.
export function docTagsBoxes(s: string): Box[] {
  return [...s.matchAll(/<loc_(\d+)><loc_(\d+)><loc_(\d+)><loc_(\d+)>([\s\S]*?)(?=<loc_\d+>|$)/g)]
    .map(([, x1, y1, x2, y2, inner]) => ({
      text: docTagsToText(inner).replace(/\n/g, " "),
      x: +x1 / 500,
      y: +y1 / 500,
      w: (+x2 - +x1) / 500,
      h: (+y2 - +y1) / 500,
    }))
    .filter((b) => b.text && b.w > 0 && b.h > 0);
}
