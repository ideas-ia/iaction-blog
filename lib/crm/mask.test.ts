// Ejecutar: node --test lib/crm/mask.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { maskText } from "./mask.ts";

test("RUT con y sin puntos, con K, deja los últimos 3 dígitos y el DV", () => {
  assert.equal(maskText("mi rut es 12.345.678-5").text, "mi rut es ••.•••.678-5");
  assert.equal(maskText("12345678-5").found[0].masked, "••.•••.678-5");
  assert.equal(maskText("12345678-5").found[0].valid, true);
  assert.equal(maskText("12345678-9").found[0].valid, false);
  assert.match(maskText("rut 10.000.013-k").text, /••\.•••\.013-K/);
  assert.equal(maskText("9.876.543-3").text, "•.•••.543-3");
});

test("teléfono, correo y secuencias largas", () => {
  assert.equal(maskText("+56 9 1234 5678").text, "+56 9 •••• 5678");
  assert.equal(maskText("912345678").text, "+56 9 •••• 5678");
  assert.equal(maskText("juan@gmail.com").text, "j•••@gmail.com");
  assert.equal(maskText("tarjeta 4111111111111111").text, "tarjeta •••• 1111");
});

test("precios y horas no se tocan aunque vengan con datos sensibles", () => {
  const r = maskText("¿$12.990 a las 8:30? mi RUT es 12345678-5 y mi fono 912345678");
  assert.equal(r.text, "¿$12.990 a las 8:30? mi RUT es ••.•••.678-5 y mi fono +56 9 •••• 5678");
  assert.equal(maskText("$1.250.000").found.length, 0);
});

test("lo ofuscado no conserva el dato original en ningún campo", () => {
  const r = maskText("12.345.678-5 juan@gmail.com +56912345678");
  assert.doesNotMatch(JSON.stringify(r), /12\.?345|juan|1234 ?5678/);
});

test("RUT, teléfonos y tarjetas escritos de otras formas también se ocultan", () => {
  for (const raw of [
    "mi rut es 12.345.678 5",
    "RUT 12.345.678‐5",
    "rut 12 345 678-5",
    "+56 2 2345 6789",
    "(9) 1234 5678",
    "9 12 34 56 78",
    "4111 1111 1111 1111",
  ]) {
    const { text, found } = maskText(raw);
    assert.ok(found.length > 0, raw);
    assert.doesNotMatch(text, /\d{3}.?\d{2,}.?\d{2,}/, `${raw} → ${text}`);
  }
  // Precios y horas no son datos sensibles.
  assert.equal(maskText("cuesta $29.990 a las 9:15").found.length, 0);
});
