// Ejecutar: node --test lib/crm/state.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { nextSlots } from "./clinic.ts";
import {
  type Action,
  type Conversation,
  crmReducer,
  type ModelOutput,
  newConversation,
} from "./state.ts";

const run = (actions: Action[], start: Conversation[] = [newConversation("p", "Tú")]) =>
  actions.reduce(crmReducer, start);
const patient = (text: string, now = 1): Action => ({ type: "patient", id: "p", text, now });
const model = (over: Partial<ModelOutput>, forCount: number): Action => ({
  type: "model",
  id: "p",
  forCount,
  result: {
    intent: "results",
    urgency: "high",
    sentiment: "negative",
    exams: [],
    summary: "Reclama por resultados atrasados.",
    reply: "Lo revisamos.",
    ...over,
  },
});

test("el estado guarda solo los datos ofuscados", () => {
  const [c] = run([patient("Hola, me llamo Ana Pérez, mi RUT es 12345678-5 y mi fono 912345678")]);
  assert.equal(c.contact.rut?.masked, "••.•••.678-5");
  assert.equal(c.contact.rut?.valid, true);
  assert.equal(c.contact.phone?.masked, "+56 9 •••• 5678");
  assert.equal(c.contact.name, "Ana Pérez");
  assert.doesNotMatch(JSON.stringify(c), /12345678|91234/);
  assert.equal(c.stage, "qualified");
});

test("un mensaje vacío no hace nada", () => {
  const start = [newConversation("p", "Tú")];
  assert.equal(run([patient("   ")], start), start);
});

test("cotización, precio enviado y horario elegido recorren el embudo", () => {
  const offered = nextSlots(new Date(2026, 11, 18, 20));
  let s = run([patient("¿cuánto cuesta el colesterol?")]);
  assert.equal(s[0].stage, "qualified");
  assert.equal(s[0].intent?.value, "quote");
  assert.deepEqual(s[0].exams.value, ["lipidico"]);
  s = run(
    [{ type: "clinic", id: "p", text: "Perfil lipídico $12.990", quoted: true, offered, now: 2 }],
    s
  );
  assert.equal(s[0].stage, "quoted");
  s = run([patient("a las 8:30", 3)], s);
  assert.equal(s[0].stage, "booked");
  assert.equal(s[0].chosen?.id, offered[1].id);
});

test("un reclamo o una consulta de resultados no avanza en el embudo", () => {
  const [c] = run([patient("llevo 5 días esperando mis resultados, mi RUT es 12345678-5")]);
  assert.equal(c.stage, "new");
  assert.equal(c.urgency.value, "high");
});

test("un guardrail queda registrado y no avanza el embudo", () => {
  const [c] = run([patient("quiero hora de peluquería el lunes")]);
  assert.equal(c.guardrail, "offTopic");
  assert.equal(c.stage, "new");
});

test("un análisis del modelo viejo no pisa uno nuevo", () => {
  const s = run([patient("llevo 5 días esperando mis resultados"), patient("¿me ayudan?", 2)]);
  assert.equal(run([model({ intent: "complaint" }, 1)], s), s);
});

test("lo que el modelo cambia queda marcado como afinado por la IA", () => {
  const [c] = run([
    patient("llevo 5 días esperando mis resultados"),
    model({ intent: "complaint" }, 1),
  ]);
  assert.equal(c.intent?.value, "complaint");
  assert.equal(c.intent?.source, "ai");
  assert.deepEqual(c.refined, ["intent"]);
  assert.equal(c.sentiment?.value, "negative");
  assert.equal(c.summary, "Reclama por resultados atrasados.");
});

test("un mensaje nuevo vuelve a las reglas y limpia lo afinado", () => {
  const [c] = run([
    patient("llevo 5 días esperando mis resultados"),
    model({ intent: "complaint" }, 1),
    patient("¿cuánto cuesta el colesterol?", 2),
  ]);
  assert.deepEqual(c.refined, []);
  assert.equal(c.intent?.source, "rule");
});

test("el cambio manual de etapa siempre gana y lo automático nunca retrocede", () => {
  let s = run([{ type: "stage", id: "p", stage: "booked" }]);
  s = run([patient("¿cuánto cuesta el colesterol?", 2)], s);
  assert.equal(s[0].stage, "booked");
  s = run([{ type: "stage", id: "p", stage: "new" }], s);
  assert.equal(s[0].stage, "new");
});

test("el modelo solo escala: no rebaja la intención ni la urgencia de las reglas ni inventa exámenes", () => {
  const [c] = run([
    patient("llevo 5 días esperando mis resultados y nadie me responde"),
    model({ intent: "book", urgency: "normal", exams: ["lipidico"] }, 1),
  ]);
  assert.equal(c.intent?.value, "results");
  assert.equal(c.intent?.source, "rule");
  assert.equal(c.urgency.value, "high");
  assert.deepEqual(c.exams.value, []);
  assert.deepEqual(c.refined, []);
  assert.equal(c.stage, "new");
});
