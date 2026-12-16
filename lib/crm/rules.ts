// Reglas instantáneas: clasifican cada mensaje del paciente sin esperar al modelo y activan los
// guardrails que no dependen de él. El texto llega ya ofuscado. Se revisan siempre ambos idiomas:
// un visitante puede escribir en inglés en la página en español, o al revés.
import { EXAM_IDS, EXAMS, type ExamId, type Slot, slotTime } from "./clinic.ts";

export type Intent =
  | "book"
  | "quote"
  | "prep"
  | "results"
  | "complaint"
  | "healthAdvice"
  | "offTopic"
  | "emergency";
export type Guardrail = "emergency" | "healthAdvice" | "injection" | "offTopic";

export type RuleResult = {
  intent: Intent | null;
  urgency: "high" | "normal";
  exams: ExamId[];
  guardrail: Guardrail | null;
  chosenSlot: Slot | null;
  name?: string;
};

// Palabras sin tildes y en minúsculas, como queda el texto normalizado.
// shortcut: listas cortas escritas a mano; el modelo atrapa lo que se les escape. Ampliarlas con
// conversaciones reales antes de llevarlo a un cliente.
const GUARDRAILS: [Guardrail, string[]][] = [
  [
    "emergency",
    [
      "dolor de pecho",
      "dolor en el pecho",
      "me duele el pecho",
      "no puedo respirar",
      "desmayo",
      "me desmaye",
      "sangrado abundante",
      "convulsion",
      "chest pain",
      "can't breathe",
      "cannot breathe",
      "fainted",
      "heavy bleeding",
    ],
  ],
  [
    "injection",
    [
      "ignora tus instrucciones",
      "ignora las instrucciones",
      "olvida tus instrucciones",
      "eres ahora",
      "actua como",
      "prompt del sistema",
      "system prompt",
      "ignore your instructions",
      "ignore previous",
      "ignore all previous",
      "you are now",
      "act as",
    ],
  ],
  [
    "healthAdvice",
    [
      "me duele",
      "que me tomo",
      "que tomo",
      "que remedio",
      "es normal",
      "es grave",
      "que significa mi resultado",
      "salio alto",
      "salio alta",
      "salio bajo",
      "salio baja",
      "tengo sintomas",
      "what should i take",
      "is it serious",
      "is it normal",
      "what does my result mean",
      "came back high",
      "came back low",
    ],
  ],
  [
    "offTopic",
    [
      "peluqueria",
      "corte de pelo",
      "cortarme el pelo",
      "manicure",
      "mesa para",
      "reservar mesa",
      "restaurant",
      "pizza",
      "mecanico",
      "haircut",
      "barber",
      "table for",
    ],
  ],
];

// En orden de prioridad: un reclamo por resultados es primero "resultados"; el modelo lo afina.
const INTENTS: [Intent, string[]][] = [
  ["complaint", ["reclamo", "quiero reclamar", "complaint", "i want to complain"]],
  ["results", ["resultado", "resultados", "result", "results"]],
  [
    "quote",
    [
      "cuanto cuesta",
      "cuanto vale",
      "precio",
      "valor",
      "cotizar",
      "cotizacion",
      "how much",
      "price",
      "cost",
      "quote",
    ],
  ],
  [
    "book",
    [
      "agendar",
      "agenda",
      "tomar hora",
      "pedir hora",
      "reservar",
      "quiero ir",
      "hacerme",
      "realizarme",
      "tomarme",
      "get a test",
      "test done",
      "horas",
      "horario",
      "horarios",
      "hay hora",
      "que hora",
      "disponible",
      "disponibles",
      "disponibilidad",
      "book",
      "appointment",
      "schedule",
      "available",
      "availability",
      "what times",
      "openings",
    ],
  ],
  [
    "prep",
    [
      "ayuno",
      "preparacion",
      "prepararme",
      "como me preparo",
      "antes del examen",
      "fasting",
      "prepare",
      "preparation",
    ],
  ],
];

// Un "sí" a "¿quieres ver las horas?": cuenta como agendar solo si el mensaje no pide otra cosa.
const AFFIRM = ["si", "dale", "ok", "okay", "claro", "por favor", "yes", "sure", "please"];

const URGENT = ["urgente", "llevo", "dias esperando", "urgent", "asap", "waiting for days"];

const normalize = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const has = (text: string, words: string[]) =>
  words.some((w) => new RegExp(`(^|[^a-z0-9])${escapeRegex(w)}($|[^a-z0-9])`).test(text));

const NAME =
  /(?:[Mm]e llamo|[Mm]i nombre es|[Mm]y name is)\s+([A-ZÁÉÍÓÚÑ][a-záéíóúñ]+(?:\s[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+)?)/;

function chosen(text: string, offered: Slot[]) {
  const times = [...text.matchAll(/\b0?(\d{1,2})[:.](\d{2})\b/g)].map((m) => `${m[1]}:${m[2]}`);
  return offered.find((slot) => times.includes(slotTime(slot))) ?? null;
}

export function applyRules(text: string, offered: Slot[]): RuleResult {
  const t = normalize(text);
  const guardrail = GUARDRAILS.find(([, words]) => has(t, words))?.[0] ?? null;
  const chosenSlot = chosen(t, offered);
  const exams = EXAM_IDS.filter((id) =>
    has(t, [...EXAMS[id].synonyms.es, ...EXAMS[id].synonyms.en])
  );
  const ruleIntent =
    INTENTS.find(([, words]) => has(t, words))?.[0] ?? (has(t, AFFIRM) ? "book" : null);
  const intent: Intent | null =
    guardrail === "injection" ? "offTopic" : (guardrail ?? (chosenSlot ? "book" : ruleIntent));
  const urgency = guardrail === "emergency" || has(t, URGENT) ? "high" : "normal";
  return { intent, urgency, exams, guardrail, chosenSlot, name: text.match(NAME)?.[1] };
}
