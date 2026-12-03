// Análisis local de la transcripción: LFM2-700M en WASM con wllama (llama.cpp). El texto no sale del navegador.
import type { Wllama, WllamaChatMessage } from "@wllama/wllama";

// Commit fijo, igual que los modelos de voz.
// shortcut: se descarga desde Hugging Face; copiar a almacenamiento propio antes de un lanzamiento masivo.
const MODEL =
  "https://huggingface.co/LiquidAI/LFM2-700M-GGUF/resolve/fd39e80d7a5ac61494ffff577e61bbbfddbd0d02/LFM2-700M-Q4_K_M.gguf";
// shortcut: una llamada más larga se analiza por su inicio y su final; resumir por tramos si hace falta el medio.
const MAX_CHARS = 8000;
export const MAX_ASPECTS = 3;

// Valores que usan la interfaz y el JSON exportado; el modelo responde con los de TRIAGE_TEXT, en la misma posición.
const CATEGORIES = ["billing", "support", "sales", "cancellation", "other"] as const;
const SATISFACTIONS = ["high", "medium", "low"] as const;
const RESOLUTIONS = ["resolved", "pending", "unresolved"] as const;
const SENTIMENT = { negativo: "negative", neutro: "neutral", positivo: "positive" } as const;

export type Sentiment = (typeof SENTIMENT)[keyof typeof SENTIMENT];
export type Triage = {
  summary: string;
  reason: string;
  category: (typeof CATEGORIES)[number];
  satisfaction: (typeof SATISFACTIONS)[number];
  resolution: (typeof RESOLUTIONS)[number];
  extras: { aspect: string; answer: string }[];
};

let llm: Wllama | undefined;

export async function loadAnalysis(onProgress: (percent: number) => void) {
  const { Wllama } = await import("@wllama/wllama");
  // shortcut: el binario WASM se baja de jsDelivr, como hace parakeet.js con el suyo; servirlo desde el sitio para no depender de terceros.
  const { default: wasm } = await import("@wllama/wllama/esm/wasm-from-cdn.js");
  const w = new Wllama(wasm);
  await w.loadModelFromUrl(MODEL, {
    n_ctx: 4096,
    // Solo CPU: es la ruta probada y la que funciona igual en todos los navegadores.
    n_gpu_layers: 0,
    n_threads: Math.min(4, Math.max(1, navigator.hardwareConcurrency - 1)),
    progressCallback: ({ loaded, total }) => onProgress((100 * loaded) / total),
  });
  llm = w;
}

// Una consulta a la vez: el sentimiento de las frases y el triaje comparten el mismo modelo.
let last: Promise<unknown> = Promise.resolve();

// La gramática generada desde el esquema obliga al modelo a devolver JSON válido con valores de la lista.
function ask<T>(messages: WllamaChatMessage[], maxTokens: number, schema: object) {
  const job = async () => {
    if (!llm) throw new Error("analysis model not loaded");
    const res = await llm.createChatCompletion({
      messages,
      max_tokens: maxTokens,
      temperature: 0,
      cache_prompt: true,
      response_format: { type: "json_schema", json_schema: { name: "r", schema, strict: true } },
    });
    return JSON.parse(String(res.choices[0].message.content)) as T;
  };
  const next = last.then(job, job);
  last = next.catch(() => {});
  return next;
}

const shot = (user: string, assistant: string): WllamaChatMessage[] => [
  { role: "user", content: user },
  { role: "assistant", content: assistant },
];

const SENTIMENT_PROMPT: WllamaChatMessage[] = [
  {
    role: "system",
    content:
      "Clasificas el sentimiento de una frase de una llamada de atención al cliente. Responde solo con una palabra: negativo, neutro o positivo.",
  },
  ...shot("Gracias, muy amable.", '"positivo"'),
  ...shot("¿Cuál es el número de mi pedido?", '"neutro"'),
  ...shot("Nadie me responde, es una vergüenza.", '"negativo"'),
  ...shot("Voy a revisar su cuenta, un momento por favor.", '"neutro"'),
];

export async function sentiment(phrase: string): Promise<Sentiment> {
  const label = await ask<keyof typeof SENTIMENT>(
    [...SENTIMENT_PROMPT, { role: "user", content: phrase }],
    8,
    { enum: Object.keys(SENTIMENT) }
  );
  return SENTIMENT[label];
}

const quoted = (values: readonly string[]) => values.map((v) => `"${v}"`).join(", ");

// El triaje se pide en el idioma de la página: con el prompt en español el modelo resume en español aunque la llamada sea en inglés.
const ES_CATEGORIES = ["facturación", "soporte técnico", "ventas", "cancelación", "otro"];
const es = {
  keys: ["resumen", "motivo", "clasificacion", "satisfaccion", "resolucion"],
  categories: ES_CATEGORIES,
  satisfactions: ["alta", "media", "baja"],
  resolutions: ["resuelto", "pendiente", "no resuelto"],
  extra: (key: string, aspect: string) =>
    `\n"${key}": respuesta en menos de quince palabras sobre «${aspect}», según la llamada.`,
  call: `Agente: Ventas, buenas tardes.
Cliente: Hola, quiero cambiar mi plan de telefonía a uno con más gigas.
Agente: Claro, tenemos el plan de 50 gigas. Se lo activo ahora y queda disponible mañana.
Cliente: Genial, muchas gracias.`,
  summary: "El cliente pidió un plan con más gigas y el agente activó el plan de 50 gigas.",
  reason: "cambio de plan",
  system: `Analizas la transcripción de una llamada de atención al cliente. Responde solo con un objeto JSON con estas claves:
"resumen": una frase breve, en el idioma de la llamada.
"motivo": el problema o pedido concreto del cliente, en menos de diez palabras.
"clasificacion": una de ${quoted(ES_CATEGORIES)}.
"satisfaccion": cómo quedó el cliente al final: "alta", "media" o "baja".
"resolucion": "resuelto", "pendiente" o "no resuelto".`,
};

const EN_CATEGORIES = ["billing", "technical support", "sales", "cancellation", "other"];
const en: typeof es = {
  keys: ["summary", "reason", "category", "satisfaction", "resolution"],
  categories: EN_CATEGORIES,
  satisfactions: ["high", "medium", "low"],
  resolutions: ["resolved", "pending", "unresolved"],
  extra: (key, aspect) =>
    `\n"${key}": answer in under fifteen words about "${aspect}", based on the call.`,
  call: `Agent: Sales, good afternoon.
Customer: Hi, I'd like to switch my phone plan to one with more data.
Agent: Sure, we have the 50 GB plan. I'll activate it now and it will be available tomorrow.
Customer: Great, thank you very much.`,
  summary: "The customer asked for a plan with more data and the agent activated the 50 GB plan.",
  reason: "plan change",
  system: `You analyze the transcript of a customer service call. Reply only with a JSON object with these keys:
"summary": one short sentence.
"reason": the customer's specific problem or request, in under ten words.
"category": one of ${quoted(EN_CATEGORIES)}.
"satisfaction": how the customer felt at the end: "high", "medium" or "low".
"resolution": "resolved", "pending" or "unresolved".`,
};

const TRIAGE_TEXT = { es, en };

export async function triage(
  transcript: string,
  aspects: string[],
  locale: keyof typeof TRIAGE_TEXT
): Promise<Triage> {
  const t = TRIAGE_TEXT[locale];
  const [summary, reason, category, satisfaction, resolution] = t.keys;
  const text =
    transcript.length > MAX_CHARS
      ? `${transcript.slice(0, MAX_CHARS / 2)}\n…\n${transcript.slice(-MAX_CHARS / 2)}`
      : transcript;
  const extraKeys = aspects.map((_, i) => `extra_${i + 1}`);
  // Los topes solo evitan respuestas interminables; el largo real lo pide el prompt.
  const short = { type: "string", maxLength: 160 };
  const res = await ask<Record<string, string>>(
    [
      {
        role: "system",
        content: t.system + aspects.map((aspect, i) => t.extra(extraKeys[i], aspect)).join(""),
      },
      ...shot(
        t.call,
        JSON.stringify({
          [summary]: t.summary,
          [reason]: t.reason,
          [category]: t.categories[2],
          [satisfaction]: t.satisfactions[0],
          [resolution]: t.resolutions[0],
        })
      ),
      { role: "user", content: text },
    ],
    400,
    {
      type: "object",
      properties: {
        [summary]: { type: "string", maxLength: 300 },
        [reason]: short,
        [category]: { enum: t.categories },
        [satisfaction]: { enum: t.satisfactions },
        [resolution]: { enum: t.resolutions },
        ...Object.fromEntries(extraKeys.map((key) => [key, short])),
      },
      required: [...t.keys, ...extraKeys],
      additionalProperties: false,
    }
  );
  return {
    summary: res[summary],
    reason: res[reason],
    category: CATEGORIES[t.categories.indexOf(res[category])],
    satisfaction: SATISFACTIONS[t.satisfactions.indexOf(res[satisfaction])],
    resolution: RESOLUTIONS[t.resolutions.indexOf(res[resolution])],
    extras: aspects.map((aspect, i) => ({ aspect, answer: res[extraKeys[i]] })),
  };
}
