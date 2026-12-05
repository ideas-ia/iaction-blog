// Abre un PDF en el navegador y convierte sus páginas en imágenes para pasarlas por los motores de OCR.
import type { PDFPageProxy } from "pdfjs-dist";

// shortcut: solo las primeras 10 páginas por PDF; subir el tope si se procesan expedientes largos.
const MAX_PAGES = 10;

/** Abre un PDF con pdf.js. Quien lo abre lo cierra con `pdf.loadingTask.destroy()`. */
export async function openPdf(file: Blob) {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerPort ??= new Worker(
    new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url),
    { type: "module" }
  );
  return pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
}

/** Página de un PDF → imagen PNG. */
export async function pageImage(page: PDFPageProxy): Promise<Blob> {
  // Escala 2 ≈ 144 ppp: suficiente para OCR sin generar imágenes enormes.
  const viewport = page.getViewport({ scale: 2 });
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  await page.render({ canvas, viewport }).promise;
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("pdf: página vacía"))), "image/png")
  );
}

export async function pdfToImages(file: Blob): Promise<Blob[]> {
  const pdf = await openPdf(file);
  try {
    const pages: Blob[] = [];
    for (let i = 1; i <= Math.min(pdf.numPages, MAX_PAGES); i++) {
      pages.push(await pageImage(await pdf.getPage(i)));
    }
    return pages;
  } finally {
    await pdf.loadingTask.destroy();
  }
}
