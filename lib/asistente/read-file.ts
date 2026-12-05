// Lee el texto de un archivo de texto, de una imagen (OCR) o de un PDF, con los motores del demo
// extractor. El archivo no sale del equipo.
import { type EngineId, runEngine } from "@/lib/extractor/engines";
import { openPdf, pageImage } from "@/lib/extractor/pdf";
import { pageText } from "./text";

/** Sin Granite: pesa 550 MB y pide WebGPU, demasiado para leer un adjunto. */
export type ReaderId = Exclude<EngineId, "granite">;

const ocr = async (engine: ReaderId, image: Blob) =>
  (await runEngine(engine, image, { onProgress: () => {} })).text;

/** Con menos letras que esto, la página se toma por un escaneo y pasa por OCR. */
const MIN_PAGE_TEXT = 20;

async function readPdf(
  file: Blob,
  engine: ReaderId,
  onPage: (page: number, pages: number) => void
) {
  const pdf = await openPdf(file);
  try {
    const pages: string[] = [];
    // shortcut: sin tope de páginas ni botón para cancelar; un escaneo largo tarda segundos por página.
    for (let i = 1; i <= pdf.numPages; i++) {
      onPage(i, pdf.numPages);
      const page = await pdf.getPage(i);
      let text = pageText((await page.getTextContent()).items);
      if (text.trim().length < MIN_PAGE_TEXT) text = await ocr(engine, await pageImage(page));
      pages.push(text.trim());
    }
    return pages.filter(Boolean).join("\n\n");
  } finally {
    await pdf.loadingTask.destroy();
  }
}

/** Texto de un archivo de texto, de una imagen (OCR) o de un PDF (su capa de texto, u OCR en las páginas escaneadas). */
export function readFile(
  file: File,
  engine: ReaderId,
  onPage: (page: number, pages: number) => void
): Promise<string> {
  if (file.type.startsWith("text/") || /\.(txt|md)$/i.test(file.name)) return file.text();
  const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
  return isPdf ? readPdf(file, engine, onPage) : ocr(engine, file);
}
