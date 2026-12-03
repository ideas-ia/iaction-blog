// Exporta la tabla de resultados (primera fila = encabezados) a CSV o Excel, en el navegador.

export type Cell = string | number | null | undefined;

// Texto que empieza con = + - @ se neutraliza: Excel lo ejecutaría como fórmula (el OCR lee documentos de terceros).
const safe = (v: string) => (/^[=+\-@\t\r]/.test(v) ? `'${v}` : v);

export function toCsv(rows: Cell[][]): string {
  return rows
    .map((row) =>
      row
        .map((v) => {
          if (v == null) return "";
          if (typeof v === "number") return String(v);
          const s = safe(v);
          return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
        })
        .join(",")
    )
    .join("\r\n");
}

function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadCsv(rows: Cell[][], name: string) {
  // BOM para que Excel abra el UTF-8 con tildes correctas.
  save(new Blob([`﻿${toCsv(rows)}`], { type: "text/csv;charset=utf-8" }), name);
}

export async function downloadXlsx(rows: Cell[][], name: string) {
  const { default: writeXlsxFile } = await import("write-excel-file/browser");
  // En xlsx las celdas de texto son String, nunca fórmulas: no hace falta neutralizar.
  await writeXlsxFile(rows.map((row) => row.map((v) => v ?? null))).toFile(name);
}
