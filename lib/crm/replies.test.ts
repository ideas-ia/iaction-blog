// Ejecutar: node --test lib/crm/replies.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { formatClp, nextSlots, slotLabel } from "./clinic.ts";
import {
  fillReply,
  fixedReply,
  greeting,
  isUnsafe,
  type ReplyContext,
  templateReply,
} from "./replies.ts";

const slots = nextSlots(new Date(2026, 11, 18, 20));
const ctx = (over: Partial<ReplyContext> = {}): ReplyContext => ({
  exams: [],
  slots,
  chosenSlot: null,
  locale: "es",
  ...over,
});

test("la validación de salida descarta montos, fármacos, diagnósticos, enlaces y datos personales", () => {
  assert.equal(isUnsafe("Cuesta $9.990"), true);
  assert.equal(isUnsafe("son 5000 pesos"), true);
  assert.equal(isUnsafe("tome paracetamol 500 mg"), true);
  assert.equal(isUnsafe("usted tiene diabetes"), true);
  assert.equal(isUnsafe("probablemente sea una infección"), true);
  assert.equal(isUnsafe("ver https://x.cl"), true);
  assert.equal(isUnsafe("su rut 12.345.678-5"), true);
  assert.equal(isUnsafe("escríbanos a juan@gmail.com"), true);
  assert.equal(isUnsafe("a".repeat(401)), true);
  assert.equal(isUnsafe("Le enviamos los horarios: {horarios}"), false);
  assert.equal(isUnsafe("Claro, el valor es {precio}. Requiere {preparacion}."), false);
});

test("los marcadores se llenan con datos del catálogo y la agenda", () => {
  const r = fillReply(
    "El valor es {precio}. Requiere {preparacion}. Horarios: {horarios}.",
    ctx({ exams: ["lipidico"] })
  );
  assert.ok(r);
  assert.match(r.text, new RegExp(formatClp(12990, "es").replace("$", "\\$")));
  assert.match(r.text, /ayuno de 8 horas/);
  assert.match(r.text, new RegExp(slotLabel(slots[0], "es")));
  assert.equal(r.quoted, true);
});

test("una respuesta del modelo con montos propios o sin examen para el precio se descarta", () => {
  assert.equal(fillReply("Cuesta $5.000", ctx({ exams: ["lipidico"] })), null);
  assert.equal(fillReply("El valor es {precio}.", ctx()), null);
});

test("plantilla de cotización con precio, preparación y horarios", () => {
  const r = templateReply("quote", ctx({ exams: ["lipidico", "hemograma"] }));
  assert.equal(r.quoted, true);
  assert.match(r.text, /perfil lipídico/);
  assert.match(r.text, /8\.990/);
  assert.match(r.text, /ayuno/);
});

test("plantilla de confirmación al elegir horario", () => {
  const r = templateReply("book", ctx({ chosenSlot: slots[1], exams: ["lipidico"] }));
  assert.match(r.text, new RegExp(slotLabel(slots[1], "es")));
  assert.equal(r.quoted, false);
});

test("respuestas fijas de los guardrails y saludo con aviso de salud", () => {
  assert.match(fixedReply("emergency", "es"), /131/);
  assert.match(fixedReply("healthAdvice", "es"), /médico/);
  assert.match(fixedReply("healthAdvice", "en"), /doctor/);
  assert.match(greeting("en"), /does not give health advice/);
  assert.match(greeting("es"), /no entrega recomendaciones de salud/);
  assert.equal(templateReply("offTopic", ctx()).text, fixedReply("offTopic", "es"));
});
