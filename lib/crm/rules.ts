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
export type Faq = "location" | "hours" | "insurance" | "order" | "resultsTime" | "home";

export type RuleResult = {
  intent: Intent | null;
  urgency: "high" | "normal";
  exams: ExamId[];
  guardrail: Guardrail | null;
  chosenSlot: Slot | null;
  name?: string;
  faq: Faq | null;
  /** Solo se despide, agradece o dice que no. */
  close: boolean;
  cancel: boolean;
  reschedule: boolean;
  /** Pidió una hora o un día que no está entre los ofrecidos. */
  missedTime: boolean;
  /** "Solo el X" deja solo esos; "sin el X" los saca. */
  only: boolean;
  removed: ExamId[];
  /** Pidió un examen que el catálogo de la demo no tiene. */
  unknownExam: boolean;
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
      "desmayar",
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
      "paracetamol",
      "ibuprofeno",
      "aspirina",
      "antibiotico",
      "medicamento",
      "pastilla",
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
      "restaurante",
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
  [
    "results",
    ["resultado", "resultados", "result", "results", "me hice", "me realice", "me tome el"],
  ],
  // Después de resultados: "nadie me responde mis resultados" lo afina el modelo (Marta, modo ejecutivo).
  [
    "complaint",
    [
      "nadie me contesta",
      "nadie me responde",
      "nadie contesta",
      "nadie responde",
      "pesimo",
      "pesima",
      "mala atencion",
      "verguenza",
      "indignado",
      "indignada",
      "nobody answers",
      "no one answers",
      "terrible service",
    ],
  ],
  [
    "quote",
    [
      "cuanto cuesta",
      "cuanto vale",
      "precio",
      "valor",
      "cotizar",
      "cuanto es",
      "cuanto sale",
      "total",
      "cotizacion",
      "how much",
      "price",
      "cost",
      "quote",
    ],
  ],
  // Antes de agendar: "¿cuántas horas de ayuno?" pregunta la preparación, no los horarios.
  ["prep", ["horas de ayuno", "cuantas horas", "hours of fasting", "how many hours"]],
  [
    "book",
    [
      "agendar",
      "agenda",
      "tomar hora",
      "pedir hora",
      "reservar",
      "quiero ir",
      "hora",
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
      "fast",
      "tomar agua",
      "agua",
      "cafe",
      "comer",
      "water",
      "coffee",
      "eat",
      "prepare",
      "preparation",
    ],
  ],
];

// Un "sí" a "¿quieres ver las horas?": cuenta como agendar solo si el mensaje no pide otra cosa.
const AFFIRM = ["si", "dale", "ok", "okay", "claro", "por favor", "yes", "sure", "please"];

const FAQS: [Faq, string[]][] = [
  [
    "resultsTime",
    [
      "cuanto demoran",
      "cuanto se demoran",
      "cuanto tardan",
      "how long for",
      "how long until",
      "how long do results",
      "results ready",
    ],
  ],
  // Antes del horario: "¿atienden con Fonasa?" pregunta por la cobertura.
  ["insurance", ["fonasa", "isapre", "convenio", "bono", "insurance"]],
  [
    "location",
    [
      "donde estan",
      "donde queda",
      "direccion",
      "ubicados",
      "ubicacion",
      "where are you",
      "address",
    ],
  ],
  [
    "hours",
    [
      "atienden",
      "horario de atencion",
      "abren",
      "cierran",
      "opening hours",
      "are you open",
      "open on",
    ],
  ],
  ["order", ["orden medica", "orden del medico", "medical order", "referral", "prescription"]],
  ["home", ["domicilio", "a la casa", "home visit", "at home"]],
];

const CLOSE =
  /^(no|nop|no gracias|gracias|muchas gracias|ok gracias|listo gracias|perfecto gracias|chao|chau|adios|hasta luego|nos vemos|bye|thanks|thank you|no thanks|no thank you)$/;
const CANCEL = ["cancelar", "cancela", "anular", "anula", "cancel"];
// En Chile "cancelar" también es pagar: "¿puedo cancelar con tarjeta?".
const PAY = [
  "tarjeta",
  "efectivo",
  "transferencia",
  "debito",
  "credito",
  "pagar",
  "pago",
  "card",
  "cash",
];
const RESCHEDULE = [
  "cambiar la hora",
  "cambiar mi hora",
  "cambiame la hora",
  "cambia la hora",
  "cambiar el horario",
  "reagendar",
  "otra hora",
  "otro horario",
  "reschedule",
  "change my appointment",
  "change the time",
  "another time",
];
const OTHER_TIME = [
  "la tarde",
  "esta tarde",
  "de tarde",
  "lunes",
  "martes",
  "miercoles",
  "jueves",
  "viernes",
  "sabado",
  "domingo",
  "otro dia",
  "afternoon",
  "evening",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
];
// "Solo"/"just" seguido del examen: "mejor solo el hemograma", no "solo quiero saber…".
const ONLY =
  /(?:^|[^a-z])(?:solo|solamente|only|just) (?:(?:el|la|los|las|un|una|the|a) )?([a-z]+(?: [a-z]+){0,2})/;
// Sin "sacar" ni "drop": "sacar hora" y "drop by" piden una hora.
const REMOVE = /(?:^|[^a-z])(sin|quita|quitar|quitame|elimina|no quiero|remove|without)(?=[^a-z])/;
const UNKNOWN_EXAMS = [
  "embarazo",
  "pcr",
  "covid",
  "vih",
  "ecografia",
  "radiografia",
  "resonancia",
  "scanner",
  "mamografia",
  "papanicolau",
  "electrocardiograma",
  "antigeno",
  "pregnancy",
  "x-ray",
  "ultrasound",
  "mri",
];

const URGENT = [
  "urgente",
  "llevo",
  "dias esperando",
  "urgent",
  "asap",
  "waiting for days",
  "been waiting",
];
const WEEKDAYS = [
  ["domingo", "sunday"],
  ["lunes", "monday"],
  ["martes", "tuesday"],
  ["miercoles", "wednesday"],
  ["jueves", "thursday"],
  ["viernes", "friday"],
  ["sabado", "saturday"],
];

// El apóstrofo tipográfico (’) es el que ponen por defecto macOS e iOS: "I can’t breathe".
const normalize = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[‘’]/g, "'").toLowerCase();

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const has = (text: string, words: string[]) =>
  words.some((w) => new RegExp(`(^|[^a-z0-9])${escapeRegex(w)}($|[^a-z0-9])`).test(text));

const NAME =
  /(?:[Mm]e llamo|[Mm]i nombre es|[Mm]y name is)\s+([A-ZÁÉÍÓÚÑ][a-záéíóúñ]+(?:\s[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+)?)/;

const ORDINALS: [number, string[]][] = [
  [0, ["la primera", "el primero", "primera opcion", "the first", "first one"]],
  [1, ["la segunda", "el segundo", "segunda opcion", "the second", "second one"]],
  [2, ["la tercera", "el tercero", "la ultima", "el ultimo", "the third", "third one", "the last"]],
];

const hourOf = (slot: Slot) => Number(slotTime(slot).split(":")[0]);

/** Horario elegido entre los ofrecidos; si nombra otro día, no es ninguno de ellos. */
function chosen(text: string, offered: Slot[]) {
  const slot = candidate(text, offered);
  const day = WEEKDAYS.findIndex((names) => has(text, names));
  return slot && (day < 0 || new Date(slot.at).getDay() === day) ? slot : null;
}

/** "8:30", "8.30", "8 y media", "a las 8", "la segunda". */
function candidate(text: string, offered: Slot[]) {
  const times = [...text.matchAll(/\b0?(\d{1,2})[:.](\d{2})\b/g)].map((m) => `${m[1]}:${m[2]}`);
  for (const m of text.matchAll(/\b(\d{1,2}) y (media|cuarto)\b/g))
    times.push(`${m[1]}:${m[2] === "media" ? "30" : "15"}`);
  const exact = offered.find((slot) => times.includes(slotTime(slot)));
  if (exact) return exact;
  // Un ordinal suelto, en un mensaje corto: "es la primera vez que vengo" no elige hora.
  const short = text.split(/\s+/).length <= 5 && !has(text, ["vez", "veces", "time"]);
  const ordinal = short ? ORDINALS.find(([, words]) => has(text, words))?.[0] : undefined;
  if (ordinal !== undefined && offered[ordinal]) return offered[ordinal];
  // "a las 8" sin minutos: la primera hora ofrecida de las 8.
  const hour = text.match(/\b(?:a las|at) (\d{1,2})\b(?![:.]\d)/)?.[1];
  return hour ? (offered.find((slot) => hourOf(slot) === Number(hour)) ?? null) : null;
}

/** A lo más una letra de diferencia (cambiada, sobrante o faltante). */
function oneTypo(a: string, b: string) {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1);
  return a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
}

/** Exámenes nombrados: sinónimo exacto o en plural; las palabras largas aceptan un error de tipeo. */
function examsIn(text: string): ExamId[] {
  const t = text.replace(/tengo una consulta/g, "");
  const words = t.split(/[^a-z]+/).filter((w) => w.length >= 7);
  const found = EXAM_IDS.filter((id) => {
    const synonyms = [...EXAMS[id].synonyms.es, ...EXAMS[id].synonyms.en];
    const plural = synonyms.flatMap((w) => [w, `${w}s`, `${w}es`]);
    if (has(t, plural)) return true;
    // "consulta" no: "consultar" no es la consulta médica.
    const long = id === "consulta" ? [] : synonyms.filter((w) => w.length >= 7 && !w.includes(" "));
    return long.some((w) => words.some((x) => oneTypo(x, w)));
  });
  // "El médico me pidió un hemograma": con otro examen, "médico" no es la consulta, salvo que la nombre.
  const gp = has(t, ["medicina general", "consulta medica", "gp visit"]);
  return found.length > 1 && !gp ? found.filter((id) => id !== "consulta") : found;
}

/** Exámenes que siguen a "solo"/"just". */
function onlyIn(t: string): ExamId[] {
  const m = t.match(ONLY);
  return m ? examsIn(m[1]) : [];
}

/** Exámenes que siguen a "sin", "quita"…, hasta la próxima coma o "quiero". */
function removedIn(t: string): ExamId[] {
  const m = t.match(REMOVE);
  if (!m || m.index === undefined) return [];
  const after = t.slice(m.index + m[0].length).split(/[,.;]| pero | y quiero | quiero /)[0];
  return examsIn(after);
}

export function applyRules(text: string, offered: Slot[]): RuleResult {
  const t = normalize(text);
  const guardrail = GUARDRAILS.find(([, words]) => has(t, words))?.[0] ?? null;
  const chosenSlot = chosen(t, offered);
  const exams = examsIn(t);
  const removed = removedIn(t);
  const ruleIntent =
    INTENTS.find(([, words]) => has(t, words))?.[0] ??
    // Nombrar un examen o decir "sí" a las horas es agendar.
    (exams.length || has(t, AFFIRM) ? "book" : null);
  const intent: Intent | null =
    guardrail === "injection" ? "offTopic" : (guardrail ?? (chosenSlot ? "book" : ruleIntent));
  const urgency = guardrail === "emergency" || has(t, URGENT) ? "high" : "normal";
  const reschedule = has(t, RESCHEDULE);
  const asksTime = /\b\d{1,2}[:.]\d{2}\b|\b(?:a las|at) \d{1,2}\b/.test(t) || has(t, OTHER_TIME);
  return {
    intent,
    urgency,
    exams: exams.filter((id) => !removed.includes(id)),
    guardrail,
    chosenSlot,
    name: text.match(NAME)?.[1],
    faq: FAQS.find(([, words]) => has(t, words))?.[0] ?? null,
    close: CLOSE.test(
      t
        .replace(/[^a-z ]/g, " ")
        .trim()
        .replace(/\s+/g, " ")
    ),
    cancel: has(t, CANCEL) && !has(t, PAY) && !reschedule,
    reschedule,
    missedTime: offered.length > 0 && !chosenSlot && asksTime,
    only: onlyIn(t).length > 0,
    removed,
    unknownExam: has(t, UNKNOWN_EXAMS),
  };
}
