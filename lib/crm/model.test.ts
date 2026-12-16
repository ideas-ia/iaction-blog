// Ejecutar: node --test lib/crm/model.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { buildPrompt, modelSchema, parseModelOutput } from "./model.ts";

test("las etiquetas en español vuelven a los identificadores internos", () => {
  const r = parseModelOutput(
    {
      intencion: "reclamo",
      urgencia: "alta",
      sentimiento: "negativo",
      examenes: ["perfil lipídico"],
      resumen: "Reclama.",
    },
    "es"
  );
  assert.deepEqual(r, {
    intent: "complaint",
    urgency: "high",
    sentiment: "negative",
    exams: ["lipidico"],
    summary: "Reclama.",
  });
});

test("y las etiquetas en inglés también", () => {
  const r = parseModelOutput(
    {
      intent: "off topic",
      urgency: "normal",
      sentiment: "neutral",
      exams: ["urinalysis", "blood glucose"],
      summary: "Wants a haircut.",
    },
    "en"
  );
  assert.equal(r.intent, "offTopic");
  assert.deepEqual(r.exams, ["orina", "glicemia"]);
});

test("el prompt lleva la conversación ofuscada y solo pide clasificar", () => {
  const msgs = buildPrompt(
    [{ from: "patient", text: "mi RUT es ••.•••.678-5, ¿cuánto cuesta?", at: 1 }],
    "es"
  );
  assert.equal(msgs[0].role, "system");
  assert.match(msgs[0].content, /sin montos ni datos personales/);
  assert.doesNotMatch(msgs[0].content, /respuesta/);
  assert.match(msgs.at(-1)?.content ?? "", /••\.•••\.678-5/);
  const withClinic = buildPrompt(
    [
      { from: "patient", text: "hemograma", at: 1 },
      { from: "clinic", text: "Listo, quedaste agendado.", at: 2 },
    ],
    "es"
  );
  assert.doesNotMatch(withClinic.at(-1)?.content ?? "", /agendado/);
});

test("el esquema restringe intención y exámenes a las listas", () => {
  const schema = modelSchema("es") as {
    properties: Record<string, { enum?: string[]; items?: { enum: string[] } }>;
  };
  assert.ok(schema.properties.intencion.enum?.includes("fuera de alcance"));
  assert.ok(schema.properties.examenes.items?.enum.includes("perfil lipídico"));
});
