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
      respuesta: "Lo revisamos.",
    },
    "es"
  );
  assert.deepEqual(r, {
    intent: "complaint",
    urgency: "high",
    sentiment: "negative",
    exams: ["lipidico"],
    summary: "Reclama.",
    reply: "Lo revisamos.",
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
      reply: "We can't help with that.",
    },
    "en"
  );
  assert.equal(r.intent, "offTopic");
  assert.deepEqual(r.exams, ["orina", "glicemia"]);
});

test("el prompt lleva la conversación ofuscada y prohíbe escribir montos", () => {
  const msgs = buildPrompt(
    [{ from: "patient", text: "mi RUT es ••.•••.678-5, ¿cuánto cuesta?", at: 1 }],
    "es"
  );
  assert.equal(msgs[0].role, "system");
  assert.match(msgs[0].content, /\{precio\}/);
  assert.match(msgs[0].content, /recomendaciones de salud|medicamentos/);
  assert.match(msgs.at(-1)?.content ?? "", /••\.•••\.678-5/);
});

test("el esquema restringe intención y exámenes a las listas", () => {
  const schema = modelSchema("es") as {
    properties: Record<string, { enum?: string[]; items?: { enum: string[] } }>;
  };
  assert.ok(schema.properties.intencion.enum?.includes("fuera de alcance"));
  assert.ok(schema.properties.examenes.items?.enum.includes("perfil lipídico"));
});
