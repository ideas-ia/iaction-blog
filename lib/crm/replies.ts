// Respuestas de la clínica: siempre plantillas. El modelo de 700M inventaba exámenes, reservas y
// promesas, y cambiaba de "tú" a "usted"; solo clasifica y arma la ficha.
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
import type { Faq, Guardrail, Intent } from "./rules.ts";
import { type Conversation, type Heard, understood } from "./state.ts";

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
    total: (amount: string) => `Total: ${amount}.`,
    noSuchTime: "No me quedan horas a esa hora o ese día en esta demo.",
    reschedule: "Claro.",
    cancelled: (slot: string) => `Listo. Anulé tu hora del ${slot}. Si quieres otra, escríbeme.`,
    noBooking: "No tienes horas agendadas en este chat. ¿Quieres agendar una?",
    close: (slot?: string) =>
      slot ? `Perfecto. Te esperamos el ${slot}.` : "Perfecto. Si necesitas algo más, escríbeme.",
    data: (name: string | undefined, slot?: string) =>
      `Gracias${name ? `, ${name}` : ""}. Dejé tus datos en la ficha${slot ? `; tu hora del ${slot} queda a tu nombre` : ""}.`,
    onlyExams: (list: string) => `Listo, quedó solo ${list}.`,
    removedAll: (list: string) => `Listo, saqué ${list}.`,
    bookingNow: (slot: string, list: string) => `Tu hora del ${slot} queda para ${list}.`,
    unknownExam: (list: string) => `Ese examen no está en este demo. Tenemos ${list}.`,
    faq: {
      location: "Estamos en Av. Demo 123, Santiago (dirección ficticia de esta demo).",
      hours:
        "Atendemos de lunes a viernes de 8:00 a 18:00; la toma de muestras es de 8:00 a 10:30.",
      insurance:
        "En esta demo los valores son particulares. En la versión real se informa la cobertura de Fonasa o de tu isapre.",
      order: "Para los exámenes de laboratorio de esta demo no necesitas orden médica.",
      resultsTime: "La mayoría de los resultados están en 1 a 2 días hábiles y llegan por correo.",
      home: "En esta demo no hay toma de muestras a domicilio; puedes venir en los horarios disponibles.",
    },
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
    total: (amount: string) => `Total: ${amount}.`,
    noSuchTime: "I don't have openings at that time or day in this demo.",
    reschedule: "Sure.",
    cancelled: (slot: string) =>
      `Done. I cancelled your ${slot} appointment. Write me if you want another one.`,
    noBooking: "You don't have any appointments in this chat. Would you like to book one?",
    close: (slot?: string) =>
      slot ? `Great. See you ${slot}.` : "Great. If you need anything else, just write.",
    data: (name: string | undefined, slot?: string) =>
      `Thanks${name ? `, ${name}` : ""}. I saved your details${slot ? `; your ${slot} appointment is under your name` : ""}.`,
    onlyExams: (list: string) => `Done, now it's just ${list}.`,
    removedAll: (list: string) => `Done, I removed ${list}.`,
    bookingNow: (slot: string, list: string) => `Your ${slot} appointment is now for ${list}.`,
    unknownExam: (list: string) => `That test isn't in this demo. We offer ${list}.`,
    faq: {
      location: "We're at 123 Demo Ave, Santiago (a made-up address for this demo).",
      hours: "We're open Monday to Friday, 8:00 to 18:00; samples are taken from 8:00 to 10:30.",
      insurance:
        "Prices in this demo are private rates. The real version shows your Fonasa or isapre coverage.",
      order: "The lab tests in this demo don't need a doctor's order.",
      resultsTime: "Most results are ready in 1 to 2 business days and arrive by email.",
      home: "This demo has no home sample collection; you can come at any available time.",
    },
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
/** Precios y, con más de un examen, el total. */
const prices = (ctx: ReplyContext) => {
  const t = T[ctx.locale];
  const sum = ctx.exams.reduce((n, id) => n + EXAMS[id].price, 0);
  const total = ctx.exams.length > 1 ? ` ${t.total(formatClp(sum, ctx.locale))}` : "";
  return `${t.prices(priceList(ctx))}${total}`;
};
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

/** Exámenes agregados a lo ya cotizado: se cotiza solo lo nuevo; con hora reservada, va a esa hora. */
function addedReply(ctx: ReplyContext): Reply | null {
  const t = T[ctx.locale];
  const added = { ...ctx, exams: ctx.added ?? [] };
  if (!added.exams.length || !ctx.quotedBefore || ctx.chosenSlot) return null;
  const quote = `${prices(added)} ${t.prep(prepList(added))}`;
  const text = ctx.booking
    ? `${t.addedTo(names(added), slotLabel(ctx.booking, ctx.locale))} ${quote}`
    : `${t.addedAsk(names(added))} ${quote} ${t.askTimes}`;
  return { text, quoted: true };
}

/** Lo que se cotiza o agenda: necesita un examen; si no hay, se pregunta cuál. */
function saleReply(intent: "quote" | "prep" | "book", ctx: ReplyContext): Reply {
  const t = T[ctx.locale];
  if (!ctx.exams.length) return { text: t.whichExam(examNames(ctx.locale)), quoted: false };
  if (intent === "prep") return { text: t.prep(prepList(ctx)), quoted: false };
  if (intent === "book" && ctx.quotedBefore) return { text: t.slots(slotList(ctx)), quoted: false };
  const quote = `${prices(ctx)} ${t.prep(prepList(ctx))}`;
  // Cotizar trae los horarios; pedir un examen por primera vez, precio y preparación, y se ofrecen las horas.
  const next = intent === "quote" ? t.slots(slotList(ctx)) : t.askTimes;
  return { text: `${quote} ${next}`, quoted: true };
}

export function templateReply(intent: Intent | null, ctx: ReplyContext): Reply {
  const t = T[ctx.locale];
  const say = (text: string) => ({ text, quoted: false });
  if (intent === "emergency" || intent === "healthAdvice" || intent === "offTopic")
    return say(fixedReply(intent, ctx.locale));
  // Agregar un examen es cotizarlo; si pregunta resultados o preparación, se responde eso.
  const added = intent === null || intent === "quote" || intent === "book" ? addedReply(ctx) : null;
  if (added) return added;
  if (ctx.chosenSlot) {
    const prep = ctx.exams.length ? ` ${t.prep(prepList(ctx))}` : "";
    return say(t.booked(slotLabel(ctx.chosenSlot, ctx.locale), names(ctx)) + prep);
  }
  if (intent === "results") return say(t.results);
  if (intent === "complaint") return say(t.complaint);
  if (intent === "quote" || intent === "prep" || intent === "book") return saleReply(intent, ctx);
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

/** Las reglas entendieron el último mensaje: se responde al tiro y el modelo solo completa la ficha. */
export const rulesHeard = (c: Conversation) => !!c.guardrail || greets(c) || understood(c.last);

/** "Solo el X" o "sin el X": lo que quedó, con su precio o con la hora ya reservada. */
function examEditReply(h: Heard, ctx: ReplyContext, booking?: string): Reply {
  const t = T[ctx.locale];
  if (!ctx.exams.length) {
    const gone = names({ ...ctx, exams: h.removed });
    return { text: `${t.removedAll(gone)} ${t.whichExam(examNames(ctx.locale))}`, quoted: false };
  }
  const now = booking ? t.bookingNow(booking, names(ctx)) : `${prices(ctx)} ${t.askTimes}`;
  return { text: `${t.onlyExams(names(ctx))} ${now}`, quoted: !booking };
}

/** Anular, cambiar o pedir otra hora, y despedirse. */
function bookingReply(h: Heard, ctx: ReplyContext, booking?: string): string | null {
  const t = T[ctx.locale];
  if (h.cancel) return h.cancelled ? t.cancelled(slotLabel(h.cancelled, ctx.locale)) : t.noBooking;
  if (h.reschedule) return `${t.reschedule} ${t.slots(slotList(ctx))}`;
  if (h.missedTime) return `${t.noSuchTime} ${t.slots(slotList(ctx))}`;
  if (h.close) return t.close(booking);
  return null;
}

/** "Quiero agendar un hemograma, ¿dónde están?": la respuesta fija y lo que pidió. */
function faqReply(h: Heard, faq: Faq, ctx: ReplyContext): Reply {
  const text = T[ctx.locale].faq[faq];
  const sale = h.intent === "quote" || h.intent === "book" || h.intent === "prep";
  const rest = sale && ctx.exams.length ? templateReply(h.intent, ctx) : null;
  return rest ? { ...rest, text: `${text} ${rest.text}` } : { text, quoted: false };
}

/** Respuestas a lo que pidió el último mensaje que no son una intención: anular, horas, datos… */
function heardReply(c: Conversation, ctx: ReplyContext): Reply | null {
  const h = c.last;
  if (!h || ctx.chosenSlot) return null;
  const t = T[ctx.locale];
  const say = (text: string) => ({ text, quoted: false });
  const booking = ctx.booking ? slotLabel(ctx.booking, ctx.locale) : undefined;
  if (h.faq) return faqReply(h, h.faq, ctx);
  if (h.unknownExam && !h.exams.length) return say(t.unknownExam(examNames(ctx.locale)));
  if (h.only || h.removed.length) return examEditReply(h, ctx, booking);
  const text = bookingReply(h, ctx, booking);
  if (text) return say(text);
  if (h.data && !h.intent && !h.exams.length)
    return say(t.data(c.contact.name?.split(" ")[0], booking));
  return null;
}

/** Respuesta de plantilla para el estado actual de una conversación. El modelo nunca redacta. */
export function replyFor(c: Conversation, now: Date, locale: Locale): Reply & { offered: Slot[] } {
  // El paciente saluda primero: la clínica se presenta (con el aviso de salud) una sola vez.
  if (!c.guardrail && greets(c)) {
    const first = !c.messages.some((m) => m.from === "clinic");
    return { text: first ? greeting(locale) : T[locale].help, quoted: false, offered: [] };
  }
  const ctx = replyContext(c, now, locale);
  // La intención del último mensaje, no la de la conversación: "gracias" después de agendar no
  // vuelve a mostrar los horarios.
  const reply = c.guardrail
    ? { text: fixedReply(c.guardrail, locale), quoted: false }
    : (heardReply(c, ctx) ?? templateReply(c.last?.intent ?? null, ctx));
  return { ...reply, offered: c.chosen ? [] : offeredIn(reply.text, ctx) };
}
