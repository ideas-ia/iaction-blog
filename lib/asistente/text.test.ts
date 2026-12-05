// Ejecutar: node --test lib/asistente/text.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { fill, pageText, sentences } from "./text.ts";

test("las palabras se agrupan en frases que recuerdan dónde empiezan", () => {
  const words = ["Hola.", "¿Cómo", "estás?", "Bien"].map((text, i) => ({ text, start: i * 2 }));
  assert.deepEqual(sentences(words), [
    { text: "Hola.", start: 0 },
    { text: "¿Cómo estás?", start: 2 },
    { text: "Bien", start: 6 },
  ]);
});

test("el texto de un PDF respeta sus saltos de línea e ignora las marcas sin texto", () => {
  const items = [
    { str: "Acta del ", hasEOL: false },
    { str: "comité", hasEOL: true },
    { type: "beginMarkedContent" },
    { str: "Punto 1", hasEOL: false },
  ];
  assert.equal(pageText(items), "Acta del comité\nPunto 1");
});

test("las marcas de una traducción se reemplazan y las desconocidas se conservan", () => {
  assert.equal(fill("Página {page} de {pages}", { page: 2, pages: 5 }), "Página 2 de 5");
  assert.equal(fill("Hola {nombre}", {}), "Hola {nombre}");
});
