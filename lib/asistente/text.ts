// Funciones puras del asistente de documentos, aparte de lo que solo corre en el navegador
// para poder probarlas con `node --test`.

export type Word = { text: string; start: number };

/** Junta las palabras en frases; cada frase recuerda el segundo en que empieza. */
export function sentences(words: Word[]) {
  const out: { text: string; start: number }[] = [];
  let open = false;
  for (const word of words) {
    if (open) out[out.length - 1].text += ` ${word.text}`;
    else out.push({ text: word.text, start: word.start });
    open = !/[.?!]$/.test(word.text);
  }
  return out;
}

/** Texto de una página de PDF que ya trae su capa de texto, respetando sus saltos de línea. */
export function pageText(items: object[]): string {
  return items
    .map((item) =>
      "str" in item ? `${item.str}${"hasEOL" in item && item.hasEOL ? "\n" : ""}` : ""
    )
    .join("");
}

/** Reemplaza las marcas `{nombre}` de una traducción por sus valores. */
export function fill(text: string, values: Record<string, string | number>) {
  return text.replace(/\{(\w+)\}/g, (mark, key) => String(values[key] ?? mark));
}
