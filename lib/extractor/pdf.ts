// Convierte cada página de un PDF en imagen para pasarla por los motores de OCR.

// shortcut: solo las primeras 10 páginas por PDF; subir el tope si se procesan expedientes largos.
const MAX_PAGES = 10;

export async function pdfToImages(file: Blob): Promise<Blob[]> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerPort ??= new Worker(
    new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url),
    { type: "module" }
  );
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  try {
    const pages: Blob[] = [];
    for (let i = 1; i <= Math.min(pdf.numPages, MAX_PAGES); i++) {
      const page = await pdf.getPage(i);
      // Escala 2 ≈ 144 ppp: suficiente para OCR sin generar imágenes enormes.
      const viewport = page.getViewport({ scale: 2 });
      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      await page.render({ canvas, viewport }).promise;
      pages.push(
        await new Promise<Blob>((resolve, reject) =>
          canvas.toBlob(
            (b) => (b ? resolve(b) : reject(new Error("pdf: página vacía"))),
            "image/png"
          )
        )
      );
    }
    return pages;
  } finally {
    await pdf.loadingTask.destroy();
  }
}
