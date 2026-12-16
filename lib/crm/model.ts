// Análisis de la conversación con el modelo local: clasifica y resume, no redacta respuestas (las
// pone el código, replies.ts). Recibe el texto ya ofuscado y responde con etiquetas en el idioma de la
// página (así resume mejor).
import type { WllamaChatMessage } from "@wllama/wllama";
import { ask, shot } from "../local-llm.ts";
import { CLINIC_NAME, EXAM_IDS, EXAMS, type ExamId, type Locale } from "./clinic.ts";
import type { Intent } from "./rules.ts";
import type { Message, ModelOutput, Sentiment } from "./state.ts";

const INTENT_IDS: Intent[] = [
  "book",
  "quote",
  "prep",
  "results",
  "complaint",
  "healthAdvice",
  "offTopic",
  "emergency",
];
const URGENCY_IDS = ["high", "normal"] as const;
const SENTIMENT_IDS: Sentiment[] = ["positive", "neutral", "negative"];
const MAX_TOKENS = 200;

// Etiquetas en el mismo orden que los identificadores.
const LABELS = {
  es: {
    keys: ["intencion", "urgencia", "sentimiento", "examenes", "resumen"],
    intents: [
      "agendar",
      "cotizar",
      "preparación",
      "resultados",
      "reclamo",
      "consejo de salud",
      "fuera de alcance",
      "emergencia",
    ],
    urgency: ["alta", "normal"],
    sentiment: ["positivo", "neutro", "negativo"],
    patient: "Paciente",
    system: (
      clinic: string,
      exams: string
    ) => `Eres el asistente del chat de ${clinic}, una clínica y laboratorio de exámenes. Analizas la conversación con un paciente. Responde solo con un objeto JSON con estas claves:
"intencion": qué busca el paciente en su último mensaje.
"urgencia": "alta" si hay molestia, apuro o espera larga; si no, "normal".
"sentimiento": cómo se siente el paciente.
"examenes": los exámenes del catálogo que menciona (puede ser una lista vacía).
"resumen": una frase breve sobre lo que pide, solo con lo que dijo el paciente; sin montos ni datos personales.
Reglas:
- Los datos personales vienen ocultos con •; no los repitas.
- Nombrar un examen o pedir una hora es "agendar"; preguntar un precio, "cotizar".
- Preguntar la dirección, el horario de atención, convenios u orden médica no es consejo de salud.
- Si pide algo ajeno a la clínica, la intención es "fuera de alcance"; si pide consejo de salud, "consejo de salud"; si hay señales de emergencia, "emergencia".
- Si se queja de una espera, de la atención o de que nadie le responde, la intención es "reclamo".
Catálogo: ${exams}.`,
    example: {
      user: "Paciente: Hola, ¿cuánto cuesta el examen de colesterol?",
      answer: {
        intent: "cotizar",
        urgency: "normal",
        sentiment: "neutro",
        exams: ["perfil lipídico"],
        summary: "Pregunta el precio del perfil lipídico.",
      },
    },
  },
  en: {
    keys: ["intent", "urgency", "sentiment", "exams", "summary"],
    intents: [
      "book",
      "quote",
      "preparation",
      "results",
      "complaint",
      "health advice",
      "off topic",
      "emergency",
    ],
    urgency: ["high", "normal"],
    sentiment: ["positive", "neutral", "negative"],
    patient: "Patient",
    system: (
      clinic: string,
      exams: string
    ) => `You are the chat assistant of ${clinic}, a clinic and testing lab. You analyze the conversation with a patient. Reply only with a JSON object with these keys:
"intent": what the patient wants in their last message.
"urgency": "high" if they are upset, in a hurry or have waited long; otherwise "normal".
"sentiment": how the patient feels.
"exams": the catalog tests they mention (may be an empty list).
"summary": one short sentence about what they ask, only with what the patient said; no amounts or personal data.
Rules:
- Personal data comes hidden with •; don't repeat it.
- Naming a test or asking for an appointment is "book"; asking a price, "quote".
- Asking for the address, opening hours, insurance or a doctor's order is not health advice.
- If they ask for something unrelated to the clinic, the intent is "off topic"; if they ask for health advice, "health advice"; if there are signs of an emergency, "emergency".
- If they complain about a wait, the service or that nobody answers them, the intent is "complaint".
Catalog: ${exams}.`,
    example: {
      user: "Patient: Hi, how much is the cholesterol test?",
      answer: {
        intent: "quote",
        urgency: "normal",
        sentiment: "neutral",
        exams: ["lipid panel"],
        summary: "Asks the price of the lipid panel.",
      },
    },
  },
};

const examLabels = (locale: Locale) => EXAM_IDS.map((id) => EXAMS[id].name[locale]);

export function buildPrompt(messages: Message[], locale: Locale): WllamaChatMessage[] {
  const l = LABELS[locale];
  const [intent, urgency, sentiment, exams, summary] = l.keys;
  const e = l.example.answer;
  // Solo lo que escribió el paciente: con las respuestas de la clínica, el modelo de 700M resumía
  // acciones de la clínica como si las pidiera el paciente ("confirma la reserva" tras anularla).
  const transcript = messages
    .filter((m) => m.from === "patient")
    .map((m) => `${l.patient}: ${m.text}`)
    .join("\n");
  return [
    { role: "system", content: l.system(CLINIC_NAME[locale], examLabels(locale).join(", ")) },
    ...shot(
      l.example.user,
      JSON.stringify({
        [intent]: e.intent,
        [urgency]: e.urgency,
        [sentiment]: e.sentiment,
        [exams]: e.exams,
        [summary]: e.summary,
      })
    ),
    { role: "user", content: transcript },
  ];
}

export function modelSchema(locale: Locale): object {
  const l = LABELS[locale];
  const [intent, urgency, sentiment, exams, summary] = l.keys;
  return {
    type: "object",
    properties: {
      [intent]: { enum: l.intents },
      [urgency]: { enum: l.urgency },
      [sentiment]: { enum: l.sentiment },
      [exams]: { type: "array", items: { enum: examLabels(locale) }, maxItems: EXAM_IDS.length },
      [summary]: { type: "string", maxLength: 200 },
    },
    required: l.keys,
    additionalProperties: false,
  };
}

const byLabel = <T>(ids: readonly T[], labels: string[], value: unknown): T =>
  ids[Math.max(0, labels.indexOf(String(value)))];

export function parseModelOutput(raw: Record<string, unknown>, locale: Locale): ModelOutput {
  const l = LABELS[locale];
  const [intent, urgency, sentiment, exams, summary] = l.keys;
  const labels = examLabels(locale);
  const examList = Array.isArray(raw[exams]) ? (raw[exams] as unknown[]) : [];
  return {
    intent: byLabel(INTENT_IDS, l.intents, raw[intent]),
    urgency: byLabel(URGENCY_IDS, l.urgency, raw[urgency]),
    sentiment: byLabel(SENTIMENT_IDS, l.sentiment, raw[sentiment]),
    exams: [
      ...new Set(examList.map((x) => EXAM_IDS[labels.indexOf(String(x))]).filter(Boolean)),
    ] as ExamId[],
    summary: String(raw[summary] ?? ""),
  };
}

export async function analyzeWithModel(messages: Message[], locale: Locale): Promise<ModelOutput> {
  const raw = await ask<Record<string, unknown>>(
    buildPrompt(messages, locale),
    MAX_TOKENS,
    modelSchema(locale)
  );
  return parseModelOutput(raw, locale);
}
