// Segmentación del audio capturado en frases y reparto de pasadas de transcripción. Sin React: lo usa speech-demo.tsx.

export const RATE = 16000;
// shortcut: VAD por energía con umbral fijo; pasar a silero si el ruido de fondo corta mal las frases.
const VOICE_RMS = 0.01;
const SILENCE = RATE * 0.7; // pausa que cierra una frase
const MAX_S = 12; // frase más larga antes de forzar un corte
const KEEP_S = 1.5; // cola que un corte forzado no da por final: puede cambiar con más contexto
const PREROLL = RATE * 0.3; // audio previo a la voz, para no cortar el inicio de la primera palabra

export type Word = { text: string; start: number; end: number };

// Frase en curso de una pista de audio: se retranscribe completa en cada pasada hasta que una pausa la cierra.
export const newTrack = () => ({
  chunks: [] as Float32Array[],
  len: 0,
  speech: false,
  quiet: 0, // muestras seguidas sin voz
  sentLen: 0,
  total: 0, // muestras recibidas en la sesión; la frase en curso empieza en total - len
  onset: 0, // muestra de la sesión donde se detectó voz en la frase en curso
  // Frases cerradas en espera de su pasada final.
  done: [] as { chunks: Float32Array[]; start: number; onset: number }[],
});
export type Track = ReturnType<typeof newTrack>;

// Pasada enviada al worker; "drop" marca la de una sesión anterior, cuyo resultado se descarta.
export type Job = {
  index: number;
  kind: "all" | "cut" | "partial" | "drop";
  len: number;
  start: number; // muestra de la sesión donde empieza el audio enviado
  onset: number;
  chunks: Float32Array[];
};

// Las frases se cierran al ritmo del audio y no del worker: una pasada lenta no fusiona dos turnos.
export function close(t: Track) {
  t.done.push({ chunks: t.chunks, start: t.total - t.len, onset: t.onset });
  Object.assign(t, newTrack(), { done: t.done, total: t.total });
}

// Suma un bloque a la pista y devuelve su nivel (RMS).
export function feed(t: Track, ch: Float32Array) {
  let sum = 0;
  for (const v of ch) sum += v * v;
  const rms = Math.sqrt(sum / ch.length);
  if (rms > VOICE_RMS) {
    if (!t.speech) t.onset = t.total;
    t.speech = true;
    t.quiet = 0;
  } else t.quiet += ch.length;
  t.chunks.push(ch);
  t.len += ch.length;
  t.total += ch.length;
  if (t.speech && t.quiet >= SILENCE) close(t);
  while (!t.speech && t.len - t.chunks[0]?.length >= PREROLL)
    t.len -= t.chunks.shift()?.length ?? 0;
  return rms;
}

// Siguiente pasada: primero las frases ya cerradas; si no hay, otra parcial de la que siga en curso.
export function nextJob(tracks: Track[]): { job: Job; pcm: Float32Array<ArrayBuffer> } | null {
  let index = tracks.findIndex((t) => t.done.length);
  const closed = tracks[index]?.done.shift();
  if (!closed)
    index = tracks.findIndex(
      (t) => t.speech && (t.len > MAX_S * RATE || t.len - t.sentLen >= RATE / 2)
    );
  const t = tracks[index];
  if (!t) return null;
  const chunks = closed?.chunks ?? t.chunks;
  const pcm = new Float32Array(chunks.reduce((n, c) => n + c.length, 0));
  let offset = 0;
  for (const c of chunks) {
    pcm.set(c, offset);
    offset += c.length;
  }
  const job: Job = {
    index,
    kind: closed ? "all" : t.len > MAX_S * RATE ? "cut" : "partial",
    len: pcm.length,
    start: closed?.start ?? t.total - t.len,
    onset: closed?.onset ?? t.onset,
    chunks,
  };
  if (!closed) t.sentLen = t.len;
  return { job, pcm };
}

// Reparte el resultado de una pasada: palabras que ya son finales y texto que sigue en curso.
export function settle(sent: Job, t: Track, text: string, words: Word[]) {
  if (sent.kind === "all") return { final: words, partial: "" };
  // También un corte cuya frase se cerró mientras tanto: su pasada final ya viene en cola.
  if (sent.kind === "partial" || sent.chunks !== t.chunks) return { final: [], partial: text };
  // Corte forzado: se dan por finales las palabras con contexto suficiente y el resto sigue en curso.
  const seconds = sent.len / RATE;
  const last = words.findLastIndex((w) => w.end < seconds - KEEP_S);
  let drop = (last >= 0 ? words[last].end : seconds - 2 * KEEP_S) * RATE;
  while (t.chunks.length && t.chunks[0].length <= drop) {
    drop -= t.chunks[0].length;
    t.len -= t.chunks.shift()?.length ?? 0;
  }
  t.sentLen = 0;
  return {
    final: words.slice(0, last + 1),
    partial: words
      .slice(last + 1)
      .map((w) => w.text)
      .join(" "),
  };
}
