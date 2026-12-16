// Ejecutar: node --test lib/crm/flow.test.ts
// Conversaciones del modo paciente sacadas de pruebas sintéticas: lo que un visitante escribe de verdad.
import assert from "node:assert/strict";
import { test } from "node:test";
import { nextSlots, slotLabel } from "./clinic.ts";
import { replyFor, rulesHeard } from "./replies.ts";
import { type Conversation, crmReducer, type ModelOutput, newConversation } from "./state.ts";

const now = new Date(2026, 11, 16, 15); // miércoles 15:00: los horarios son el jueves 17
const slots = nextSlots(now);
const first = slotLabel(slots[0], "es");
const second = slotLabel(slots[1], "es");

/** Conversación del visitante: cada mensaje recibe la respuesta de plantilla. */
function chat(locale: "es" | "en" = "es") {
  let s: Conversation[] = [newConversation("p", "Tú")];
  let at = 0;
  return {
    say(text: string, model?: Partial<ModelOutput>) {
      s = crmReducer(s, { type: "patient", id: "p", text, now: ++at });
      if (model)
        s = crmReducer(s, {
          type: "model",
          id: "p",
          forCount: s[0].messages.filter((m) => m.from === "patient").length,
          result: {
            intent: "book",
            urgency: "normal",
            sentiment: "neutral",
            exams: [],
            summary: "",
            ...model,
          },
        });
      const r = replyFor(s[0], now, locale);
      s = crmReducer(s, { type: "clinic", id: "p", ...r, now: ++at });
      return r.text;
    },
    get c() {
      return s[0];
    },
  };
}

test("nombrar solo el examen es agendar: el modelo no lo vuelve reclamo ni rechazo", () => {
  const a = chat();
  assert.match(a.say("hemograma", { intent: "complaint" }), /hemograma \$8\.990/);
  assert.equal(a.c.intent?.value, "book");
  assert.equal(a.c.guardrail, null);
  const b = chat();
  const r = b.say("me llamo Pedro Rojas, quiero un perfil lipídico", { intent: "healthAdvice" });
  assert.match(r, /perfil lipídico \$12\.990/);
  assert.equal(b.c.guardrail, null);
  // Un reclamo por resultados sí lo afina el modelo (Marta, modo ejecutivo).
  const m = chat();
  m.say("llevo 5 días esperando los resultados", { intent: "complaint" });
  assert.equal(m.c.intent?.value, "complaint");
  // Si las reglas no entendieron nada, el modelo sí decide; la emergencia escala siempre.
  const e = chat();
  assert.match(e.say("me siento muy mal", { intent: "emergency" }), /SAMU 131/);
});

test("el resumen con marcadores sin rellenar se descarta", () => {
  const a = chat();
  a.say("quiero un perfil lipídico", {
    summary: "Pide un perfil lipídico con {precio} y {preparacion}.",
  });
  assert.equal(a.c.summary, null);
});

test("las reglas saben cuándo entendieron el mensaje (para responder al tiro)", () => {
  const heard = (text: string) => {
    const a = chat();
    a.say(text);
    return rulesHeard(a.c);
  };
  for (const t of [
    "hola",
    "hemograma",
    "¿cuánto cuesta?",
    "gracias",
    "¿dónde están?",
    "me duele el pecho",
  ])
    assert.equal(heard(t), true, t);
  for (const t of ["llevo una semana así", "asdf"]) assert.equal(heard(t), false, t);
});

test("elegir la hora en palabras", () => {
  for (const [pick, label] of [
    ["la primera", first],
    ["la segunda", second],
    ["la de las 8 y media", second],
    ["a las 8", first],
  ]) {
    const a = chat();
    a.say("hemograma");
    a.say("sí");
    assert.match(a.say(pick), new RegExp(`agendado el ${label}`), pick);
  }
  const en = chat("en");
  en.say("blood count");
  en.say("yes");
  assert.match(en.say("the first one"), /booked for/);
});

test("una hora que no está en la lista: se dice y se ofrecen las disponibles", () => {
  const a = chat();
  a.say("hemograma");
  a.say("sí");
  for (const t of ["a las 11:00", "¿tienen en la tarde?", "¿y el sábado?"])
    assert.match(a.say(t), /^No me quedan horas.*Horarios disponibles/, t);
});

test("despedirse, decir que no o dar los datos no repite la cotización", () => {
  const a = chat();
  a.say("hemograma");
  assert.doesNotMatch(a.say("no, gracias"), /\$/);
  assert.doesNotMatch(a.say("chao"), /\$/);
  const b = chat();
  b.say("hemograma");
  b.say("sí");
  b.say("a las 8:00");
  const data = b.say("me llamo Juan Soto, mi rut es 15.234.567-8");
  assert.match(data, /Juan/);
  assert.match(data, new RegExp(first));
  assert.doesNotMatch(data, /Horarios disponibles/);
  assert.match(b.say("gracias"), new RegExp(`Te esperamos el ${first}`));
});

test("cancelar y cambiar la hora", () => {
  const a = chat();
  a.say("hemograma");
  a.say("sí");
  a.say("a las 8:00");
  assert.match(a.say("mejor cámbiame la hora"), /Horarios disponibles/);
  assert.match(a.say("la segunda"), new RegExp(`agendado el ${second}`));
  assert.match(a.say("quiero cancelar"), new RegExp(`Anulé tu hora del ${second}`));
  assert.equal(a.c.booking, null);
  assert.match(a.say("quiero cancelar"), /No tienes horas agendadas/);
});

test("errores de tipeo, plurales y sinónimos", () => {
  const a = chat();
  assert.match(a.say("kiero hacerme un emograma"), /hemograma \$8\.990/);
  assert.match(a.say("y glisemia"), /glicemia \$4\.990/);
  assert.match(chat().say("quiero 2 hemogramas"), /hemograma/);
  assert.match(chat().say("quiero hora con un médico"), /consulta de medicina general \$25\.000/);
  assert.match(chat().say("¿tienen hora para mañana?"), /¿Qué examen necesitas\?/);
  // "consultar" no es la consulta médica.
  assert.doesNotMatch(chat().say("quiero consultar mis resultados"), /\$25\.000/);
});

test("total, quitar un examen y exámenes fuera del catálogo", () => {
  const a = chat();
  a.say("hemograma");
  a.say("perfil lipídico también");
  assert.match(a.say("¿cuánto es todo?"), /Total: \$21\.980/);
  assert.match(a.say("mejor solo el hemograma"), /^Listo, quedó solo hemograma/);
  assert.deepEqual(a.c.exams.value, ["hemograma"]);
  assert.match(a.say("sin el hemograma, quiero glicemia"), /glicemia/);
  assert.deepEqual(a.c.exams.value, ["glicemia"]);
  assert.match(chat().say("¿tienen examen de embarazo?"), /no está en este demo/);
});

test("reclamos sin la palabra reclamo y preguntas frecuentes", () => {
  const a = chat();
  assert.match(a.say("llevo una semana esperando y nadie me contesta"), /Registré tu reclamo/);
  const faq: [string, RegExp][] = [
    ["¿dónde están ubicados?", /Av\./],
    ["¿atienden los sábados?", /lunes a viernes/],
    ["¿aceptan Fonasa?", /Fonasa/],
    ["¿necesito orden médica?", /orden médica/],
    ["¿cuánto demoran los resultados?", /días hábiles/],
    ["¿toman muestras a domicilio?", /domicilio/],
  ];
  for (const [q, re] of faq) assert.match(chat().say(q), re, q);
});

test("preguntas sueltas después de cotizar no vuelven a cotizar", () => {
  const a = chat();
  a.say("¿tengo que ir en ayuno para el perfil lipídico?");
  assert.match(a.say("¿puedo tomar agua?"), /^Preparación:/);
  assert.match(a.say("¿el paracetamol sirve?"), /No entrego recomendaciones de salud/);
  const b = chat();
  b.say("¿ya están mis resultados?");
  assert.match(b.say("me hice un hemograma el lunes"), /resultados/);
  const en = chat("en");
  en.say("how much is the thyroid panel?");
  assert.match(en.say("do I need to fast?"), /^Preparation:/);
  const c = chat();
  c.say("hemograma");
  assert.match(c.say("¿quién ganó el partido?"), /^¿En qué te puedo ayudar\?/);
});

test("la ficha no suma la consulta por 'orden médica' y el modelo no sube la urgencia de lo que entendieron las reglas", () => {
  const a = chat();
  a.say("¿necesito orden médica?");
  assert.deepEqual(a.c.exams.value, []);
  const b = chat();
  b.say("hemograma", { urgency: "high" });
  assert.equal(b.c.urgency.value, "normal");
  const c = chat();
  c.say("llevo días con esto", { intent: "complaint", urgency: "high" });
  assert.equal(c.c.urgency.value, "high");
});

test("revisión: ordinales, 'cancelar' como pagar, 'sacar hora' y consulta no reservan ni suman de más", () => {
  const quoted = () => {
    const a = chat();
    a.say("hemograma");
    a.say("sí");
    return a;
  };
  let a = quoted();
  assert.doesNotMatch(a.say("es la primera vez que vengo, ¿tengo que llevar algo?"), /agendado/);
  a = quoted();
  assert.doesNotMatch(a.say("la última vez me atendieron pésimo"), /agendado/);
  a = quoted();
  a.say("a las 8:00");
  assert.doesNotMatch(a.say("¿puedo cancelar con tarjeta?"), /Anulé/);
  assert.match(a.say("no quiero cancelar, quiero cambiar la hora"), /Horarios disponibles/);
  assert.notEqual(a.c.booking, null);
  assert.match(chat().say("quiero sacar hora para un hemograma"), /hemograma \$8\.990/);
  assert.match(chat("en").say("can I drop by for a blood test tomorrow?"), /complete blood count/);
  for (const t of [
    "hola, tengo una consulta: ¿cuánto cuesta el hemograma?",
    "el médico me pidió un hemograma, ¿cuánto vale?",
    "my doctor asked for a blood test, how much is it?",
  ]) {
    const b = chat(t.startsWith("my") ? "en" : "es");
    b.say(t);
    assert.deepEqual(b.c.exams.value, ["hemograma"], t);
  }
});

test("revisión: preguntas frecuentes, agregados, 'horas', 'solo' y el modelo cuando las reglas no entienden", () => {
  assert.match(
    chat("en").say("how long do I need to fast for the cholesterol test?"),
    /^Preparation:/
  );
  assert.match(chat().say("¿atienden con Fonasa?"), /Fonasa/);
  const both = chat().say("quiero agendar un hemograma, ¿dónde están?");
  assert.match(both, /Av\. Demo/);
  assert.match(both, /hemograma \$8\.990/);
  let a = chat();
  a.say("¿cuánto cuesta el perfil lipídico?");
  assert.match(a.say("¿y los resultados del hemograma que me hice ayer?"), /resultados/);
  a = chat();
  a.say("¿cuánto cuesta el colesterol?");
  assert.match(a.say("¿cuántas horas de ayuno son?"), /^Preparación:/);
  assert.match(chat().say("solo quiero saber cuánto cuesta el hemograma"), /^Los valores son/);
  a = chat();
  a.say("hemograma y glicemia");
  a.say("¿el hemograma es solo con orden?");
  assert.deepEqual(a.c.exams.value, ["hemograma", "glicemia"]);
  // Si las reglas no entendieron, el modelo decide aunque baje de rango.
  a = chat();
  a.say("¿cuánto cuesta el hemograma?");
  a.say("mmm y para pasado temprano se podrá?", { intent: "book" });
  assert.equal(a.c.last?.intent, "book");
});

test("revisión: emergencias con apóstrofo tipográfico o 'desmayar', día distinto y 'más tarde'", () => {
  assert.match(chat("en").say("I can’t breathe"), /SAMU 131/);
  assert.match(chat().say("me siento muy mal, me voy a desmayar"), /SAMU 131/);
  const a = chat();
  a.say("hemograma");
  a.say("sí");
  assert.match(a.say("el martes a las 8:30"), /^No me quedan horas/);
  assert.doesNotMatch(a.say("lo veo más tarde, gracias"), /No me quedan horas/);
  const en = chat("en");
  en.say("I've been waiting 5 days for my results");
  assert.equal(en.c.urgency.value, "high");
});

test("si las reglas no entienden, el modelo solo desvía la respuesta hacia agendar o cotizar", () => {
  const a = chat();
  a.say("hemograma");
  a.say("sí");
  a.say("la primera");
  assert.doesNotMatch(a.say("llevo días con esto", { intent: "prep" }), /^Preparación/);
});
