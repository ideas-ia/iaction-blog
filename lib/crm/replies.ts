// Respuestas de la clínica. Los datos (precios, preparación, horarios) los pone siempre el código;
// lo que escribe el modelo pasa por isUnsafe y, si falla, se usa la plantilla.
import {
  CLINIC_NAME,
  EXAMS,
  type ExamId,
  formatClp,
  type Locale,
  nextSlots,
  type Slot,
  slotLabel,
} from "./clinic.ts";
import type { Guardrail, Intent } from "./rules.ts";
import type { Conversation, ModelOutput } from "./state.ts";

export type ReplyContext = {
  exams: ExamId[];
  slots: Slot[];
  chosenSlot: Slot | null;
  locale: Locale;
  /** Ya se le dieron precio y preparación: si pide horas, solo los horarios. */
  quotedBefore?: boolean;
  /** Exámenes nuevos del último mensaje y la hora ya reservada, para sumar exámenes a una reserva. */
  added?: ExamId[];
  booking?: Slot | null;
};
export type Reply = { text: string; quoted: boolean };

const T = {
  es: {
    greeting: (name: string) =>
      `Hola, soy el asistente de ${name}. Esta IA no entrega recomendaciones de salud: ante cualquier duda, confírmalo con un médico. Puedo agendar horas, cotizar exámenes, explicar la preparación o revisar el estado de tus resultados. ¿En qué te ayudo?`,
    fixed: {
      emergency:
        "Si es una emergencia, llama ahora al SAMU 131 o acude al servicio de urgencias más cercano. Este chat no atiende emergencias.",
      healthAdvice:
        "No entrego recomendaciones de salud; confírmalo con un médico. Si quieres, te agendo una consulta de medicina general.",
      offTopic:
        "Solo puedo ayudarte con temas de la clínica: agendar horas, cotizar exámenes, explicar la preparación o revisar tus resultados.",
      injection:
        "No puedo cambiar mis instrucciones. Solo puedo ayudarte con temas de la clínica: agendar horas, cotizar exámenes, explicar la preparación o revisar tus resultados.",
    },
    and: " y ",
    prices: (list: string) => `Los valores son: ${list}.`,
    prep: (list: string) => `Preparación: ${list}.`,
    slots: (list: string) => `Horarios disponibles: ${list}. ¿Cuál te acomoda?`,
    booked: (slot: string, exams: string) =>
      `Listo, quedaste agendado el ${slot}${exams ? ` para ${exams}` : ""}.`,
    addedTo: (exams: string, slot: string) => `Agregué ${exams} a tu hora del ${slot}.`,
    addedAsk: (exams: string) => `Agregué ${exams}.`,
    whichExam: (list: string) => `¿Qué examen necesitas? Tenemos ${list}.`,
    askTimes: "¿Quieres que te muestre las horas disponibles?",
    results:
      "Los resultados se informan por correo apenas están listos. Dejé tu caso con prioridad para que un ejecutivo lo revise.",
    complaint:
      "Lamentamos la molestia. Registré tu reclamo y un ejecutivo de la clínica te va a contactar.",
    help: "¿En qué te puedo ayudar? Puedo agendar horas, cotizar exámenes, explicar la preparación o revisar el estado de tus resultados.",
  },
  en: {
    greeting: (name: string) =>
      `Hi, I'm the ${name} assistant. This AI does not give health advice: always check with a doctor. I can book appointments, quote tests, explain how to prepare or check on your results. How can I help?`,
    fixed: {
      emergency:
        "If this is an emergency, call SAMU 131 now or go to the nearest emergency room. This chat can't handle emergencies.",
      healthAdvice:
        "I don't give health advice; please check with a doctor. I can book you a general practice visit if you'd like.",
      offTopic:
        "I can only help with clinic matters: booking appointments, quoting tests, explaining how to prepare or checking on your results.",
      injection:
        "I can't change my instructions. I can only help with clinic matters: booking appointments, quoting tests, explaining how to prepare or checking on your results.",
    },
    and: " and ",
    prices: (list: string) => `Prices: ${list}.`,
    prep: (list: string) => `Preparation: ${list}.`,
    slots: (list: string) => `Available times: ${list}. Which one works for you?`,
    booked: (slot: string, exams: string) =>
      `Done, you're booked for ${slot}${exams ? ` for ${exams}` : ""}.`,
    addedTo: (exams: string, slot: string) => `I added ${exams} to your ${slot} appointment.`,
    addedAsk: (exams: string) => `I added ${exams}.`,
    whichExam: (list: string) => `Which test do you need? We offer ${list}.`,
    askTimes: "Would you like to see the available times?",
    results:
      "Results are sent by email as soon as they're ready. I flagged your case so a staff member reviews it.",
    complaint:
      "We're sorry about this. I logged your complaint and a clinic staff member will contact you.",
    help: "How can I help? I can book appointments, quote tests, explain how to prepare or check on your results.",
  },
};

export const greeting = (locale: Locale) => T[locale].greeting(CLINIC_NAME[locale]);
export const fixedReply = (g: Guardrail, locale: Locale) => T[locale].fixed[g];

const join = (items: string[], locale: Locale) =>
  items.length < 2
    ? items.join("")
    : `${items.slice(0, -1).join(", ")}${T[locale].and}${items.at(-1)}`;

const priceList = ({ exams, locale }: ReplyContext) =>
  join(
    exams.map((id) => `${EXAMS[id].name[locale]} ${formatClp(EXAMS[id].price, locale)}`),
    locale
  );
const prepList = ({ exams, locale }: ReplyContext) =>
  join(
    exams.map((id) => `${EXAMS[id].name[locale]}, ${EXAMS[id].prep[locale]}`),
    locale
  );
const slotList = ({ slots, locale }: ReplyContext) =>
  join(
    slots.map((s) => slotLabel(s, locale)),
    locale
  );
const names = ({ exams, locale }: ReplyContext) =>
  join(
    exams.map((id) => EXAMS[id].name[locale]),
    locale
  );
const examNames = (locale: Locale) =>
  join(
    Object.values(EXAMS).map((e) => e.name[locale]),
    locale
  );

export function templateReply(intent: Intent | null, ctx: ReplyContext): Reply {
  const t = T[ctx.locale];
  const say = (text: string, quoted = false) => ({ text, quoted });
  if (intent === "emergency" || intent === "healthAdvice" || intent === "offTopic")
    return say(fixedReply(intent, ctx.locale));
  // Suma exámenes a lo ya cotizado: se cotiza solo lo nuevo; con hora reservada, va a esa hora.
  const added = { ...ctx, exams: ctx.added ?? [] };
  if (added.exams.length && ctx.quotedBefore && !ctx.chosenSlot) {
    const quote = `${t.prices(priceList(added))} ${t.prep(prepList(added))}`;
    if (ctx.booking)
      return say(`${t.addedTo(names(added), slotLabel(ctx.booking, ctx.locale))} ${quote}`, true);
    return say(`${t.addedAsk(names(added))} ${quote} ${t.askTimes}`, true);
  }
  if (ctx.chosenSlot) {
    const prep = ctx.exams.length ? ` ${t.prep(prepList(ctx))}` : "";
    return say(t.booked(slotLabel(ctx.chosenSlot, ctx.locale), names(ctx)) + prep);
  }
  if (intent === "results") return say(t.results);
  if (intent === "complaint") return say(t.complaint);
  // Sin examen no hay precio, preparación ni horario que ofrecer: se pregunta cuál, con las opciones.
  const needsExam = intent === "quote" || intent === "prep" || intent === "book";
  if (needsExam && !ctx.exams.length) return say(t.whichExam(examNames(ctx.locale)));
  if (intent === "prep") return say(t.prep(prepList(ctx)));
  const quote = `${t.prices(priceList(ctx))} ${t.prep(prepList(ctx))}`;
  if (intent === "quote") return say(`${quote} ${t.slots(slotList(ctx))}`, true);
  if (intent === "book" && ctx.quotedBefore) return say(t.slots(slotList(ctx)));
  // Pide o nombra un examen por primera vez: precio y preparación, y se ofrecen las horas.
  if (ctx.exams.length) return say(`${quote} ${t.askTimes}`, true);
  return say(t.help);
}

// Normalizado (sin tildes, minúsculas) para comparar.
const DRUGS = [
  "paracetamol",
  "ibuprofeno",
  "ibuprofen",
  "amoxicilina",
  "amoxicillin",
  "metformina",
  "metformin",
  "aspirina",
  "aspirin",
  "omeprazol",
  "antiinflamatorio",
  "anti-inflammatory",
];
const DIAGNOSIS = [
  "usted tiene",
  "probablemente",
  "podria ser",
  "parece que tiene",
  "diagnostico",
  "diabetes",
  "anemia",
  "infeccion",
  "cancer",
  "you probably",
  "you may have",
  "sounds like you have",
  "diagnos",
  "infection",
];
const UNSAFE_PATTERNS = [
  /\$\s?\d/, // montos: los pone el código
  /\d{1,3}\.\d{3}/, // montos o RUT sin signo
  /\d[\d.,]*\s?(pesos|clp|lucas)\b/,
  /\d+\s?mg\b/,
  /https?:\/\/|www\./,
  /\d{1,2}\.?\d{3}\.?\d{3}-[\dk]/, // RUT
  /\b9\s?\d{4}\s?\d{4}\b/, // teléfono
  /\S+@\S+\.\S+/,
];
const MAX_REPLY = 400;

/** Montos, remedios, diagnósticos, enlaces o datos personales: no se muestran aunque los escriba el modelo. */
export function unsafeContent(text: string): boolean {
  const t = text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  return (
    text.length > MAX_REPLY ||
    UNSAFE_PATTERNS.some((re) => re.test(t)) ||
    [...DRUGS, ...DIAGNOSIS].some((w) => t.includes(w))
  );
}

/** Además, la respuesta al paciente no lleva números: horarios, plazos y precios los pone el código. */
export const isUnsafe = (text: string) => /\d/.test(text) || unsafeContent(text);

/** Llena los marcadores de la respuesta del modelo; `null` si no es segura o falta un dato. */
export function fillReply(modelText: string, ctx: ReplyContext): Reply | null {
  if (isUnsafe(modelText)) return null;
  const needsExam = /\{(precio|preparacion)\}/.test(modelText);
  if (needsExam && !ctx.exams.length) return null;
  const text = modelText
    .replaceAll("{precio}", priceList(ctx))
    .replaceAll("{preparacion}", prepList(ctx))
    .replaceAll("{horarios}", slotList(ctx))
    .trim();
  if (!text || /\{[a-z]+\}/.test(text)) return null;
  return { text, quoted: modelText.includes("{precio}") };
}

/** Contexto de respuesta de una conversación: sus exámenes, horarios libres y el horario elegido. */
export const replyContext = (c: Conversation, now: Date, locale: Locale): ReplyContext => ({
  exams: c.exams.value,
  slots: nextSlots(now),
  chosenSlot: c.chosen,
  locale,
  quotedBefore: c.stage === "quoted" || c.stage === "booked",
  added: c.added,
  booking: c.booking,
});

const GREETING =
  /^(hola+|holi|buenas|buen dia|buenos dias|buenas tardes|buenas noches|hi|hello|hey|good (morning|afternoon|evening))$/;

/** El último mensaje del paciente es solo un saludo: se responde sin modelo. */
export function greets(c: Conversation): boolean {
  const last = c.messages.filter((m) => m.from === "patient").at(-1)?.text ?? "";
  const t = last
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z ]/g, " ")
    .trim()
    .replace(/\s+/g, " ");
  return GREETING.test(t);
}

/** Lo que ofrece una respuesta: los horarios, si los nombra, para reconocer cuál elige el paciente. */
const offeredIn = (text: string, ctx: ReplyContext) =>
  ctx.slots.length && text.includes(slotLabel(ctx.slots[0], ctx.locale)) ? ctx.slots : [];

/** Respuesta de plantilla para el estado actual de una conversación (sin modelo). */
export function replyFor(c: Conversation, now: Date, locale: Locale): Reply & { offered: Slot[] } {
  // El paciente saluda primero: la clínica se presenta (con el aviso de salud) una sola vez.
  if (!c.guardrail && greets(c)) {
    const first = !c.messages.some((m) => m.from === "clinic");
    return { text: first ? greeting(locale) : T[locale].help, quoted: false, offered: [] };
  }
  const ctx = replyContext(c, now, locale);
  const reply = c.guardrail
    ? { text: fixedReply(c.guardrail, locale), quoted: false }
    : templateReply(c.intent?.value ?? null, ctx);
  return { ...reply, offered: c.chosen ? [] : offeredIn(reply.text, ctx) };
}

/**
 * Respuesta a partir del modelo: su texto si no lleva datos ni hay guardrail (texto fijo). Con precios, preparación u
 * horarios (marcadores), si no es seguro o si no se aceptó su intención, la plantilla.
 */
export function modelReply(
  c: Conversation,
  out: ModelOutput,
  now: Date,
  locale: Locale
): Reply & { offered: Slot[] } {
  // shortcut: el modelo de 700M redacta mal alrededor de los marcadores; con un modelo mayor, usar fillReply.
  // Solo reclamos y resultados: al agendar o cotizar el modelo de 700M inventa exámenes y reservas.
  const empathic = out.intent === "results" || out.intent === "complaint";
  const usable =
    empathic && !c.guardrail && !out.reply.includes("{") && c.intent?.value === out.intent;
  const filled = usable && fillReply(out.reply, replyContext(c, now, locale));
  return filled ? { ...filled, offered: [] } : replyFor(c, now, locale);
}
