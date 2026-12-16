// Estado del CRM simulado. Solo guarda texto ya ofuscado: maskText corre antes que todo lo demás.
import { EXAM_IDS, EXAMS, type ExamId, type Slot } from "./clinic.ts";
import { maskText, type Sensitive } from "./mask.ts";
import { unsafeContent } from "./replies.ts";
import { applyRules, type Guardrail, type Intent, type RuleResult } from "./rules.ts";

export type Sentiment = "positive" | "neutral" | "negative";
export type ModelOutput = {
  intent: Intent;
  urgency: "high" | "normal";
  sentiment: Sentiment;
  exams: ExamId[];
  summary: string;
};
export type Stage = "new" | "qualified" | "quoted" | "booked";
export const STAGES: Stage[] = ["new", "qualified", "quoted", "booked"];
export type Source = "rule" | "ai";
export type Sourced<T> = { value: T; source: Source };
export type Refinable = "intent" | "urgency" | "sentiment" | "exams";
export type Message = { from: "patient" | "clinic"; text: string; at: number };
/** Lo que se entendió del último mensaje del paciente: reglas y, si ellas no entendieron, el modelo. */
export type Heard = RuleResult & { data: boolean; cancelled: Slot | null };

export type Conversation = {
  id: string;
  name: string;
  messages: Message[];
  unread: boolean;
  stage: Stage;
  contact: { name?: string; rut?: Sensitive; phone?: Sensitive; email?: Sensitive };
  intent: Sourced<Intent> | null;
  urgency: Sourced<"high" | "normal">;
  sentiment: Sourced<Sentiment> | null;
  exams: Sourced<ExamId[]>;
  summary: string | null;
  guardrail: Guardrail | null;
  refined: Refinable[];
  offered: Slot[];
  /** Horario elegido en el último mensaje del paciente, para confirmar la hora. */
  chosen: Slot | null;
  /** Hora ya reservada: los exámenes que se agreguen después van a esa misma hora. */
  booking: Slot | null;
  /** Exámenes nombrados por primera vez en el último mensaje del paciente. */
  added: ExamId[];
  last: Heard | null;
};

export type Action =
  | { type: "patient"; id: string; text: string; now: number }
  | { type: "clinic"; id: string; text: string; quoted: boolean; offered: Slot[]; now: number }
  | { type: "model"; id: string; forCount: number; result: ModelOutput }
  | { type: "stage"; id: string; stage: Stage }
  | { type: "read"; id: string };

export const newConversation = (id: string, name: string): Conversation => ({
  id,
  name,
  messages: [],
  unread: false,
  stage: "new",
  contact: {},
  intent: null,
  urgency: { value: "normal", source: "rule" },
  sentiment: null,
  exams: { value: [], source: "rule" },
  summary: null,
  guardrail: null,
  refined: [],
  offered: [],
  chosen: null,
  booking: null,
  added: [],
  last: null,
});

/** Las reglas entendieron el último mensaje: se responde sin esperar al modelo. */
export const understood = (h: Heard | null) =>
  !!h &&
  !!(
    h.intent ||
    h.guardrail ||
    h.exams.length ||
    h.removed.length ||
    h.chosenSlot ||
    h.faq ||
    h.close ||
    h.cancel ||
    h.reschedule ||
    h.missedTime ||
    h.unknownExam ||
    h.data
  );

export const patientCount = (c: Conversation) =>
  c.messages.filter((m) => m.from === "patient").length;

// Lo automático solo avanza; el cambio manual ("stage") puede mover a cualquier etapa.
const advance = (c: Conversation, to: Stage): Stage =>
  STAGES.indexOf(to) > STAGES.indexOf(c.stage) ? to : c.stage;

// Reclamos, resultados, preparación y guardrails no son ventas: no mueven el embudo.
const isSale = (c: Conversation) =>
  !c.guardrail && (!c.intent || c.intent.value === "book" || c.intent.value === "quote");

function qualify(c: Conversation): Conversation {
  if (c.chosen) return { ...c, stage: advance(c, "booked") };
  const hasData = c.exams.value.length > 0 || Object.keys(c.contact).length > 0;
  return isSale(c) && hasData ? { ...c, stage: advance(c, "qualified") } : c;
}

function onPatient(c: Conversation, text: string, now: number): Conversation {
  const masked = maskText(text.trim());
  const rules = applyRules(masked.text, c.offered);
  const contact = { ...c.contact };
  for (const s of masked.found) if (s.kind !== "number") contact[s.kind] = s;
  if (rules.name) contact.name = rules.name;
  // "Solo el X" cambia algo si había otros exámenes.
  const only = rules.only && c.exams.value.some((id) => !rules.exams.includes(id));
  const kept = only ? [] : c.exams.value.filter((id) => !rules.removed.includes(id));
  const exams = [...new Set([...kept, ...rules.exams])];
  const data = !!rules.name || masked.found.some((f) => f.kind !== "number");
  const cancelled = rules.cancel ? c.booking : null;
  return qualify({
    ...c,
    messages: [...c.messages, { from: "patient", text: masked.text, at: now }],
    unread: true,
    contact,
    intent: rules.intent ? { value: rules.intent, source: "rule" } : c.intent,
    // Un caso urgente sigue urgente aunque el paciente después escriba "gracias".
    urgency: rules.urgency === "high" ? { value: "high", source: "rule" } : c.urgency,
    exams: { value: exams, source: "rule" },
    guardrail: rules.guardrail,
    refined: [],
    chosen: rules.chosenSlot,
    booking: rules.cancel ? null : (rules.chosenSlot ?? c.booking),
    added: rules.exams.filter((id) => !c.exams.value.includes(id)),
    last: { ...rules, only, data, cancelled },
    // Anular la hora saca al paciente de "agendado" (es el único retroceso automático).
    stage: cancelled ? "quoted" : c.stage,
  });
}

const GUARDRAIL_INTENTS: Partial<Record<Intent, Guardrail>> = {
  emergency: "emergency",
  healthAdvice: "healthAdvice",
  offTopic: "offTopic",
};

// El modelo de 700M se equivoca: solo puede escalar lo que vieron las reglas (intención más grave,
// urgencia alta). Los exámenes salen solo del catálogo, para no cotizar algo que el paciente no nombró.
const RANK: Intent[] = [
  "prep",
  "book",
  "quote",
  "results",
  "complaint",
  "offTopic",
  "healthAdvice",
  "emergency",
];

const plain = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

/** El resumen nombra un examen que el paciente no mencionó: el modelo lo inventó. */
function inventsExam(summary: string, exams: ExamId[]) {
  const text = plain(summary);
  return EXAM_IDS.some(
    (id) =>
      !exams.includes(id) &&
      [
        EXAMS[id].name.es,
        EXAMS[id].name.en,
        ...EXAMS[id].synonyms.es,
        ...EXAMS[id].synonyms.en,
      ].some((w) => text.includes(plain(w)))
  );
}

/**
 * Qué puede cambiar el modelo. Si las reglas entendieron el mensaje, solo afina un reclamo por resultados:
 * con "hemograma" a secas el modelo de 700M decía "reclamo" o "consejo de salud", y subía la urgencia en
 * mensajes normales. Emergencia escala siempre. Si no entendieron nada, decide el modelo; un rechazo,
 * solo si no había otra intención.
 */
function modelMay(c: Conversation, r: ModelOutput) {
  const from = c.intent ? RANK.indexOf(c.intent.value) : -1;
  const heard = understood(c.last);
  const service = c.last?.intent === "results" || c.last?.intent === "complaint";
  const refusal = r.intent === "offTopic" || r.intent === "healthAdvice";
  const allowed = heard
    ? c.last?.intent === "results" && r.intent === "complaint"
    : !(refusal && c.intent);
  const accepted =
    r.intent === "emergency"
      ? from < RANK.indexOf("emergency")
      : allowed && RANK.indexOf(r.intent) > from;
  const urgent = r.urgency === "high" && c.urgency.value !== "high" && (!heard || service);
  // La ficha solo escala, pero la respuesta a un mensaje que las reglas no entendieron puede bajar a
  // agendar o cotizar: "¿y para mañana temprano?" después de cotizar. Solo esas: con "llevo días con
  // esto" el modelo de 700M dijo "preparación".
  const sale = r.intent === "book" || r.intent === "quote";
  const steers = accepted || (!heard && sale && c.intent?.value !== "emergency");
  return { accepted, urgent, steers };
}

function onModel(c: Conversation, r: ModelOutput): Conversation {
  const refined: Refinable[] = [];
  const escalate = <T>(field: Refinable, current: Sourced<T> | null, value: T, up: boolean) => {
    if (!up) return current;
    if (current) refined.push(field);
    return { value, source: "ai" as const };
  };
  const { accepted, urgent, steers } = modelMay(c, r);
  const next: Conversation = {
    ...c,
    intent: escalate("intent", c.intent, r.intent, accepted),
    urgency: escalate("urgency", c.urgency, r.urgency, urgent) ?? c.urgency,
    sentiment: { value: r.sentiment, source: "ai" },
    // El resumen lo ve el ejecutivo: sin montos ni consejos, y con los datos sensibles ofuscados.
    // Con marcadores sin rellenar ({precio}) el modelo copió el formato del prompt.
    summary:
      unsafeContent(r.summary) || inventsExam(r.summary, c.exams.value) || /[{}]/.test(r.summary)
        ? null
        : maskText(r.summary).text,
    guardrail: c.guardrail ?? (accepted ? GUARDRAIL_INTENTS[r.intent] : null) ?? null,
    last: steers && c.last ? { ...c.last, intent: r.intent } : c.last,
  };
  return qualify({ ...next, refined });
}

export function crmReducer(state: Conversation[], action: Action): Conversation[] {
  const update = (fn: (c: Conversation) => Conversation) => {
    let changed = false;
    const next = state.map((c) => {
      if (c.id !== action.id) return c;
      const n = fn(c);
      changed ||= n !== c;
      return n;
    });
    return changed ? next : state;
  };
  switch (action.type) {
    case "patient":
      return action.text.trim() ? update((c) => onPatient(c, action.text, action.now)) : state;
    case "clinic":
      return update((c) => ({
        ...c,
        messages: [
          ...c.messages,
          { from: "clinic", text: maskText(action.text).text, at: action.now },
        ],
        offered: action.offered.length ? action.offered : c.offered,
        stage: action.quoted ? advance(c, "quoted") : c.stage,
      }));
    case "model":
      return update((c) => (patientCount(c) === action.forCount ? onModel(c, action.result) : c));
    case "stage":
      return update((c) => ({ ...c, stage: action.stage }));
    case "read":
      return update((c) => (c.unread ? { ...c, unread: false } : c));
  }
}
