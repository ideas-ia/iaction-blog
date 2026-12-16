// Clínica y laboratorio ficticio de la demo: catálogo con precios y preparación, y agenda simulada.
// Los precios, la preparación y los horarios salen siempre de aquí, nunca del modelo.

export type Locale = "es" | "en";
export type ExamId = "hemograma" | "lipidico" | "glicemia" | "tiroideo" | "orina" | "consulta";

type Exam = {
  name: Record<Locale, string>;
  price: number;
  prep: Record<Locale, string>;
  // Palabras con que un paciente lo pide, sin tildes y en minúsculas (así se compara el texto).
  synonyms: Record<Locale, string[]>;
};

export const CLINIC_NAME: Record<Locale, string> = {
  es: "Clínica y Laboratorio Demo",
  en: "Demo Clinic and Lab",
};

const FASTING = { es: "ayuno de 8 horas", en: "8-hour fast" };
const NONE = { es: "sin preparación", en: "no preparation needed" };

export const EXAMS: Record<ExamId, Exam> = {
  hemograma: {
    name: { es: "hemograma", en: "complete blood count" },
    price: 8990,
    prep: NONE,
    synonyms: {
      es: ["hemograma", "examen de sangre"],
      en: ["blood count", "cbc", "blood test"],
    },
  },
  lipidico: {
    name: { es: "perfil lipídico", en: "lipid panel" },
    price: 12990,
    prep: FASTING,
    synonyms: {
      es: ["perfil lipidico", "colesterol", "trigliceridos"],
      en: ["lipid", "cholesterol"],
    },
  },
  glicemia: {
    name: { es: "glicemia", en: "blood glucose" },
    price: 4990,
    prep: FASTING,
    synonyms: { es: ["glicemia", "glucosa", "azucar"], en: ["glucose", "blood sugar"] },
  },
  tiroideo: {
    name: { es: "perfil tiroideo", en: "thyroid panel" },
    price: 18990,
    prep: NONE,
    synonyms: { es: ["tiroideo", "tiroides"], en: ["thyroid"] },
  },
  orina: {
    name: { es: "orina completa", en: "urinalysis" },
    price: 5990,
    prep: { es: "primera orina de la mañana", en: "first morning urine" },
    synonyms: { es: ["orina"], en: ["urine", "urinalysis"] },
  },
  consulta: {
    name: { es: "consulta de medicina general", en: "general practice visit" },
    price: 25000,
    prep: NONE,
    synonyms: {
      es: ["consulta", "medico", "medicina general", "doctor", "doctora"],
      en: ["doctor", "gp visit", "appointment with a doctor"],
    },
  },
};

export const EXAM_IDS = Object.keys(EXAMS) as ExamId[];

export const formatClp = (amount: number, locale: Locale) =>
  new Intl.NumberFormat(locale === "es" ? "es-CL" : "en-US", {
    style: "currency",
    currency: "CLP",
    currencyDisplay: "narrowSymbol",
  }).format(amount);

export type Slot = { id: string; at: string };

const HOURS: [number, number][] = [
  [8, 0],
  [8, 30],
  [9, 15],
  [10, 0],
];

/** Próximos horarios libres de la agenda ficticia: días hábiles, nunca en el pasado. */
export function nextSlots(now: Date, count = 3): Slot[] {
  const slots: Slot[] = [];
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  while (slots.length < count) {
    const weekday = day.getDay();
    if (weekday !== 0 && weekday !== 6) {
      for (const [h, m] of HOURS) {
        const at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m);
        if (at > now && slots.length < count)
          slots.push({ id: at.toISOString(), at: at.toISOString() });
      }
    }
    day.setDate(day.getDate() + 1);
  }
  return slots;
}

/** Hora como la escribe la gente: "8:30". */
export const slotTime = (slot: Slot) => {
  const d = new Date(slot.at);
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
};

export function slotLabel(slot: Slot, locale: Locale) {
  const d = new Date(slot.at);
  const weekday = new Intl.DateTimeFormat(locale === "es" ? "es-CL" : "en-US", {
    weekday: "long",
  }).format(d);
  return locale === "es"
    ? `${weekday} ${d.getDate()} a las ${slotTime(slot)}`
    : `${weekday} ${d.getDate()} at ${slotTime(slot)}`;
}
