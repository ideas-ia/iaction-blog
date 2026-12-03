"use client";

import { CircleCheck, Download, Loader2, Mic, Play, Sparkles, Square } from "lucide-react";
import { Fragment, useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useI18n } from "@/lib/i18n-context";
import { cn } from "@/lib/utils";
import {
  loadAnalysis,
  MAX_ASPECTS,
  type Sentiment,
  sentiment,
  type Triage,
  triage,
} from "./speech-analysis";
import type { WorkerIn, WorkerOut } from "./speech-worker";

const RATE = 16000;
// shortcut: VAD por energía con umbral fijo; pasar a silero si el ruido de fondo corta mal las frases.
const VOICE_RMS = 0.01;
const SILENCE = RATE * 0.7; // pausa que cierra una frase
const MAX_S = 12; // frase más larga antes de forzar un corte
const KEEP_S = 1.5; // cola que un corte forzado no da por final: puede cambiar con más contexto
const PREROLL = RATE * 0.3; // audio previo a la voz, para no cortar el inicio de la primera palabra
// shortcut: umbral de similitud coseno calibrado con la llamada de ejemplo; recalibrar con voces reales.
const SAME_SPEAKER = 0.5;
const MIN_NEW_SPEAKER_S = 1.5; // una frase más corta no alcanza para abrir un hablante nuevo
// El modo "voice" no limita la cantidad de hablantes; desde el quinto los colores se repiten.
// Tonos 700 en claro y 400 en oscuro: los 500 no alcanzan contraste AA sobre ninguno de los dos fondos.
const SPEAKER_COLORS = [
  "text-primary",
  "text-amber-700 dark:text-amber-400",
  "text-emerald-700 dark:text-emerald-400",
  "text-fuchsia-700 dark:text-fuchsia-400",
];
const SENTIMENT_COLORS: Record<Sentiment, string> = {
  negative: "text-red-700 dark:text-red-400",
  neutral: "text-muted-foreground",
  positive: "text-emerald-700 dark:text-emerald-400",
};

const WORKLET = `registerProcessor("pcm", class extends AudioWorkletProcessor {
  process(inputs) {
    if (inputs[0].length) this.port.postMessage(inputs[0].map((ch) => ch.slice()));
    return true;
  }
});`;

type Source = "mic" | "sample";
const MODES = ["none", "channel", "voice"] as const;
type Mode = (typeof MODES)[number];
// Tiempos en segundos desde el inicio de la sesión: los mismos del audio grabado.
type Word = { text: string; start: number; end: number };
type Line = { who: number; label: string; text: string; start: number; end: number; words: Word[] };

// Frase en curso de una pista de audio: se retranscribe completa en cada pasada hasta que una pausa la cierra.
const newTrack = () => ({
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
type Track = ReturnType<typeof newTrack>;

// El modelo a veces pega el signo de apertura a la palabra anterior ("cliente,¿en qué").
const tidy = (text: string) => text.replace(/(\S)([¿¡])/g, "$1 $2");

const clock = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, "0")}`;

// WAV PCM16 intercalado con lo capturado en la sesión; cada canal llega como lista de bloques.
function wav(channels: Float32Array[][]) {
  const frames = channels[0].reduce((n, c) => n + c.length, 0);
  const step = channels.length * 2;
  const view = new DataView(new ArrayBuffer(44 + frames * step));
  const ascii = (at: number, text: string) => {
    for (let i = 0; i < text.length; i++) view.setUint8(at + i, text.charCodeAt(i));
  };
  ascii(0, "RIFF");
  view.setUint32(4, view.byteLength - 8, true);
  ascii(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels.length, true);
  view.setUint32(24, RATE, true);
  view.setUint32(28, RATE * step, true);
  view.setUint16(32, step, true);
  view.setUint16(34, 16, true);
  ascii(36, "data");
  view.setUint32(40, frames * step, true);
  channels.forEach((chunks, c) => {
    let at = 44 + c * 2;
    for (const chunk of chunks)
      for (const v of chunk) {
        view.setInt16(at, Math.max(-1, Math.min(1, v)) * 0x7fff, true);
        at += step;
      }
  });
  return new Blob([view], { type: "audio/wav" });
}

function DiarizationMode(props: { value: Mode; onChange: (m: Mode) => void; disabled: boolean }) {
  const s = useI18n().t.speech;
  const label = useId();
  return (
    <div className="flex flex-col gap-2">
      <span id={label} className="text-sm font-medium">
        {s.diar}
      </span>
      <ToggleGroup
        type="single"
        variant="outline"
        size="sm"
        className="flex-wrap justify-start"
        aria-labelledby={label}
        value={props.value}
        // Radix entrega "" al pulsar la opción ya activa: siempre debe quedar un modo elegido.
        onValueChange={(v) => v && props.onChange(v as Mode)}
        disabled={props.disabled}
      >
        {MODES.map((m) => (
          <ToggleGroupItem key={m} value={m}>
            {s.modes[m]}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <p className="text-sm text-muted-foreground">{s.modeHints[props.value]}</p>
    </div>
  );
}

// Frase final: quién habló, su rango de tiempo, su sentimiento y cada palabra como salto al audio.
function TranscriptLine(props: {
  line: Line;
  sentiment?: Sentiment;
  onSeek?: (t: number) => void;
}) {
  const s = useI18n().t.speech;
  const { line } = props;
  return (
    <p>
      <span className="flex items-baseline gap-2 text-xs">
        {line.label && (
          <span
            className={cn(
              "font-semibold uppercase tracking-wide",
              SPEAKER_COLORS[line.who % SPEAKER_COLORS.length]
            )}
          >
            {line.label}
          </span>
        )}
        <button
          type="button"
          className="rounded-sm tabular-nums text-muted-foreground enabled:cursor-pointer enabled:hover:text-foreground"
          disabled={!props.onSeek}
          onClick={() => props.onSeek?.(line.start)}
          aria-label={`${s.playFrom} ${clock(line.start)}`}
        >
          {clock(line.start)} – {clock(line.end)}
        </button>
        {props.sentiment && (
          <span
            className={cn(
              "rounded-full border border-current px-1.5 font-medium",
              SENTIMENT_COLORS[props.sentiment]
            )}
          >
            <span className="sr-only">{s.sentiment}: </span>
            {s.sentiments[props.sentiment]}
          </span>
        )}
      </span>
      {line.words.map((w, k) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: las palabras de una frase final no cambian.
        <Fragment key={k}>
          {/* Fuera del orden de tabulación: con teclado se salta por frase o con el reproductor. */}
          <button
            type="button"
            tabIndex={-1}
            className="rounded-sm enabled:cursor-pointer enabled:hover:bg-accent"
            title={`${clock(w.start)} – ${clock(w.end)}`}
            disabled={!props.onSeek}
            onClick={() => props.onSeek?.(w.start)}
          >
            {w.text}
          </button>{" "}
        </Fragment>
      ))}
    </p>
  );
}

// Triaje de la llamada terminada, con los aspectos extra que escriba el visitante.
function TriagePanel(props: {
  result: Triage | "running" | null;
  onRun: (aspects: string[]) => void;
  disabled: boolean;
}) {
  const s = useI18n().t.speech;
  const aspectsId = useId();
  const titleId = useId();
  const [aspects, setAspects] = useState("");
  const { result } = props;
  const running = result === "running";
  return (
    <section
      className="flex flex-col gap-3 rounded-md border border-border p-4"
      aria-labelledby={titleId}
      aria-busy={running}
    >
      <h2 id={titleId} className="text-sm font-medium">
        {s.triage}
      </h2>
      <label htmlFor={aspectsId} className="text-sm text-muted-foreground">
        {s.aspects}
      </label>
      <Input
        id={aspectsId}
        value={aspects}
        onChange={(e) => setAspects(e.target.value)}
        placeholder={s.aspectsPlaceholder}
        maxLength={200}
      />
      <Button
        size="sm"
        className="self-start"
        onClick={() =>
          props.onRun(
            aspects
              .split(",")
              .map((a) => a.trim())
              .filter(Boolean)
              .slice(0, MAX_ASPECTS)
          )
        }
        disabled={running || props.disabled}
      >
        {running ? <Loader2 className="animate-spin" /> : <Sparkles />}
        {running ? s.analyzing : s.analyze}
      </Button>
      {/* La región viva existe antes del resultado: así el lector de pantalla lo anuncia al llegar. */}
      <div aria-live="polite">
        {result && result !== "running" && (
          <dl className="grid gap-3 text-sm sm:grid-cols-3">
            {[
              { label: s.fields.summary, value: result.summary, wide: true },
              { label: s.fields.reason, value: result.reason, wide: true },
              {
                label: s.fields.category,
                value: s.categories[result.category],
                wide: false,
              },
              {
                label: s.fields.satisfaction,
                value: s.satisfactions[result.satisfaction],
                wide: false,
              },
              {
                label: s.fields.resolution,
                value: s.resolutions[result.resolution],
                wide: false,
              },
              ...result.extras.map((e) => ({
                label: e.aspect,
                value: e.answer,
                wide: true,
              })),
            ].map(({ label, value, wide }) => (
              <div key={label} className={cn(wide && "sm:col-span-3")}>
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="font-medium">{value}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </section>
  );
}

export function SpeechDemo() {
  const { t, locale } = useI18n();
  const s = t.speech;
  const [phase, setPhase] = useState<"idle" | "loading" | "ready">("idle");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<"errorModel" | "errorMic" | "errorAnalysis" | null>(null);
  const [source, setSource] = useState<Source | null>(null);
  const [mode, setMode] = useState<Mode>("none");
  const [speakerModel, setSpeakerModel] = useState<"none" | "loading" | "ready">("none");
  const [finals, setFinals] = useState<Line[]>([]);
  const [partials, setPartials] = useState<string[]>([]);
  const [speed, setSpeed] = useState<number | null>(null);
  // Audio de la última sesión, para reproducir, saltar por palabra y exportar.
  const [recording, setRecording] = useState<{ url: string; seconds: number; mode: Mode } | null>(
    null
  );
  // Análisis opcional con un modelo de lenguaje local: sentimiento por frase y triaje de la llamada.
  const [analysis, setAnalysis] = useState<"off" | "loading" | "ready">("off");
  const [analysisProgress, setAnalysisProgress] = useState(0);
  const [sentiments, setSentiments] = useState<Sentiment[]>([]); // misma posición que finals
  const [triageResult, setTriageResult] = useState<Triage | "running" | null>(null);
  const asked = useRef(0); // frases cuyo sentimiento ya se pidió
  const session = useRef(0); // descarta respuestas del análisis de una sesión anterior

  const card = useRef<HTMLDivElement>(null);
  const worker = useRef<Worker | null>(null);
  const audio = useRef<{ ctx: AudioContext; node: AudioWorkletNode } | null>(null);
  const sampleEl = useRef<HTMLAudioElement>(null);
  const sampleNode = useRef<MediaElementAudioSourceNode | null>(null);
  const player = useRef<HTMLAudioElement>(null);
  const meter = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const release = useRef<(() => void) | null>(null);
  const timer = useRef(0);
  const live = useRef({
    tracks: [newTrack()], // una pista, o una por canal en modo "channel"
    mode: "none" as Mode,
    speakers: [] as Float32Array[], // suma de huellas unitarias de cada hablante
    // shortcut: la sesión completa queda en memoria (64 KB/s por canal); limitar la duración si se usa en sesiones largas.
    rec: [] as Float32Array[][], // bloques grabados por canal
    pending: null as null | {
      index: number;
      kind: "all" | "cut" | "partial" | "drop";
      len: number;
      start: number; // muestra de la sesión donde empieza el audio enviado
      onset: number;
      chunks: Float32Array[];
    },
  });

  useEffect(
    () => () => {
      release.current?.();
      clearInterval(timer.current);
      worker.current?.terminate();
      audio.current?.ctx.close();
    },
    []
  );

  // Al cambiar de fase el botón pulsado desaparece: el foco pasa a la tarjeta en vez de perderse.
  useEffect(() => {
    if (phase !== "idle") card.current?.focus();
  }, [phase]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: baja al final cada vez que cambia el texto.
  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight });
  }, [finals, partials]);

  useEffect(() => {
    if (analysis !== "ready") return;
    const current = session.current;
    for (; asked.current < finals.length; asked.current++) {
      const i = asked.current;
      sentiment(finals[i].text).then(
        (value) =>
          current === session.current &&
          setSentiments((list) => {
            const next = [...list];
            next[i] = value;
            return next;
          }),
        // Una frase sin etiqueta no interrumpe la transcripción.
        () => {}
      );
    }
  }, [analysis, finals]);

  // Las frases se cierran al ritmo del audio y no del worker: una pasada lenta no fusiona dos turnos.
  function close(t: Track) {
    t.done.push({ chunks: t.chunks, start: t.total - t.len, onset: t.onset });
    Object.assign(t, newTrack(), { done: t.done, total: t.total });
  }

  function feed(t: Track, ch: Float32Array) {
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

  function onChunk(channels: Float32Array[]) {
    const { tracks, rec } = live.current;
    const [left, right] = channels;
    // La cantidad de canales se fija con el primer bloque para que el WAV quede parejo.
    if (!rec.length) rec.push(...channels.map(() => []));
    for (const [c, list] of rec.entries()) list.push(channels[c] ?? new Float32Array(left.length));
    const rms =
      tracks.length > 1 && right
        ? Math.max(feed(tracks[0], left), feed(tracks[1], right))
        : // Mezcla a mono: en una grabación estéreo cada hablante viene en su canal.
          feed(tracks[0], right ? left.map((v, i) => (v + right[i]) / 2) : left);
    if (meter.current) meter.current.style.transform = `scaleX(${Math.min(1, rms * 8)})`;
  }

  function tick() {
    const b = live.current;
    if (b.pending) return;
    // Primero las frases ya cerradas; si no hay, otra pasada parcial de la que siga en curso.
    let index = b.tracks.findIndex((t) => t.done.length);
    const closed = b.tracks[index]?.done.shift();
    if (!closed)
      index = b.tracks.findIndex(
        (t) => t.speech && (t.len > MAX_S * RATE || t.len - t.sentLen >= RATE / 2)
      );
    const t = b.tracks[index];
    if (!t) return;
    const chunks = closed?.chunks ?? t.chunks;
    const pcm = new Float32Array(chunks.reduce((n, c) => n + c.length, 0));
    let offset = 0;
    for (const c of chunks) {
      pcm.set(c, offset);
      offset += c.length;
    }
    const kind = closed ? "all" : t.len > MAX_S * RATE ? "cut" : "partial";
    b.pending = {
      index,
      kind,
      len: pcm.length,
      start: closed?.start ?? t.total - t.len,
      onset: closed?.onset ?? t.onset,
      chunks,
    };
    if (!closed) t.sentLen = t.len;
    worker.current?.postMessage(
      {
        type: "transcribe",
        pcm,
        embed: b.mode === "voice" && kind !== "partial",
      } satisfies WorkerIn,
      [pcm.buffer]
    );
  }

  // Quién dijo la frase: el canal en modo "channel"; en modo "voice", el hablante de huella más parecida.
  function speakerOf(index: number, seconds: number, embedding?: Float32Array) {
    const b = live.current;
    if (b.tracks.length > 1) return { who: index, label: s.channels[index] };
    if (!embedding) return { who: 0, label: "" };
    const norm = Math.hypot(...embedding);
    const unit = embedding.map((v) => v / norm);
    let who = -1;
    let best = seconds < MIN_NEW_SPEAKER_S && b.speakers.length ? -1 : SAME_SPEAKER;
    b.speakers.forEach((sumOfUnits, i) => {
      const sim =
        sumOfUnits.reduce((acc, v, k) => acc + v * unit[k], 0) / Math.hypot(...sumOfUnits);
      if (sim > best) {
        best = sim;
        who = i;
      }
    });
    if (who < 0) who = b.speakers.push(unit) - 1;
    else b.speakers[who] = b.speakers[who].map((v, k) => v + unit[k]);
    return { who, label: `${s.speaker} ${who + 1}` };
  }

  function onResult({ text, words, ms, embedding }: Extract<WorkerOut, { type: "result" }>) {
    const b = live.current;
    const sent = b.pending;
    if (!sent) return;
    b.pending = null;
    if (sent.kind === "drop") return;
    const t = b.tracks[sent.index];
    const seconds = sent.len / RATE;
    setSpeed(seconds / (ms / 1000));
    const partial = (next: string) =>
      setPartials((p) => p.map((v, i) => (i === sent.index ? tidy(next) : v)));
    const at = sent.start / RATE;
    // El modelo suele ubicar la primera palabra en el silencio previo: no puede empezar antes que la voz.
    const onset = sent.onset / RATE;
    const final = (ws: typeof words) => {
      if (!ws.length) return;
      const timed = ws.map((w) => ({
        text: tidy(w.text),
        start: +Math.max(at + w.start, onset).toFixed(2),
        end: +(at + w.end).toFixed(2),
      }));
      const line = {
        // Fuera del actualizador de estado: asignar hablante modifica las huellas acumuladas.
        ...speakerOf(sent.index, seconds, embedding),
        text: timed.map((w) => w.text).join(" "),
        start: timed[0].start,
        end: timed[timed.length - 1].end,
        words: timed,
      };
      setFinals((f) => [...f, line]);
    };
    if (sent.kind === "all") {
      final(words);
      partial("");
    } else if (sent.kind === "partial" || sent.chunks !== t.chunks) {
      // También un corte cuya frase se cerró mientras tanto: su pasada final ya viene en cola.
      partial(text);
    } else {
      // Corte forzado: se dan por finales las palabras con contexto suficiente y el resto sigue en curso.
      const last = words.findLastIndex((w) => w.end < seconds - KEEP_S);
      final(words.slice(0, last + 1));
      partial(
        words
          .slice(last + 1)
          .map((w) => w.text)
          .join(" ")
      );
      let drop = (last >= 0 ? words[last].end : seconds - 2 * KEEP_S) * RATE;
      while (t.chunks.length && t.chunks[0].length <= drop) {
        drop -= t.chunks[0].length;
        t.len -= t.chunks.shift()?.length ?? 0;
      }
      t.sentLen = 0;
    }
    tick();
  }

  function activate() {
    setError(null);
    setPhase("loading");
    const w = new Worker(new URL("./speech-worker.ts", import.meta.url), { type: "module" });
    const fail = () => {
      stop();
      w.terminate();
      setPhase("idle");
      setError("errorModel");
    };
    w.onerror = fail;
    w.onmessage = ({ data }: MessageEvent<WorkerOut>) => {
      if (data.type === "progress") setProgress(data.total ? (100 * data.loaded) / data.total : 0);
      else if (data.type === "ready") setPhase("ready");
      else if (data.type === "speakerReady") setSpeakerModel("ready");
      else if (data.type === "result") onResult(data);
      else fail();
    };
    w.postMessage({ type: "load" } satisfies WorkerIn);
    worker.current = w;
  }

  // El modelo de huella de voz solo se descarga si se elige el modo "voice".
  function chooseMode(next: Mode) {
    setMode(next);
    if (next !== "voice" || speakerModel !== "none") return;
    setSpeakerModel("loading");
    setProgress(0);
    worker.current?.postMessage({ type: "speaker" } satisfies WorkerIn);
  }

  async function enableAnalysis() {
    setError(null);
    setAnalysis("loading");
    try {
      await loadAnalysis(setAnalysisProgress);
      setAnalysis("ready");
    } catch {
      setAnalysis("off");
      setError("errorAnalysis");
    }
  }

  async function runTriage(aspects: string[]) {
    const current = session.current;
    setError(null);
    setTriageResult("running");
    const transcript = finals
      .toSorted((a, b) => a.start - b.start)
      .map((line) => (line.label ? `${line.label}: ${line.text}` : line.text))
      .join("\n");
    try {
      const result = await triage(transcript, aspects, locale);
      if (current === session.current) setTriageResult(result);
    } catch {
      if (current !== session.current) return;
      setTriageResult(null);
      setError("errorAnalysis");
    }
  }

  async function start(next: Source) {
    const b = live.current;
    // Una pasada de la sesión anterior aún en vuelo no debe escribir en la transcripción nueva.
    if (b.pending) b.pending.kind = "drop";
    // Solo la llamada de ejemplo trae un hablante por canal.
    b.tracks = mode === "channel" && next === "sample" ? [newTrack(), newTrack()] : [newTrack()];
    b.mode = mode;
    b.speakers = [];
    b.rec = [];
    if (recording) URL.revokeObjectURL(recording.url);
    setRecording(null);
    setError(null);
    setFinals([]);
    setPartials(b.tracks.map(() => ""));
    session.current++;
    asked.current = 0;
    setSentiments([]);
    setTriageResult(null);
    try {
      if (!audio.current) {
        const ctx = new AudioContext({ sampleRate: RATE });
        await ctx.audioWorklet.addModule(
          URL.createObjectURL(new Blob([WORKLET], { type: "text/javascript" }))
        );
        const node = new AudioWorkletNode(ctx, "pcm");
        node.port.onmessage = (e) => onChunk(e.data);
        // Sin salida a destination algunos navegadores no procesan el nodo; no emite sonido.
        node.connect(ctx.destination);
        audio.current = { ctx, node };
      }
      const { ctx, node } = audio.current;
      await ctx.resume();
      if (next === "mic") {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
        });
        const src = ctx.createMediaStreamSource(stream);
        src.connect(node);
        release.current = () => {
          src.disconnect();
          for (const track of stream.getTracks()) track.stop();
        };
      } else {
        const el = sampleEl.current;
        if (!el) return;
        sampleNode.current ??= ctx.createMediaElementSource(el);
        const src = sampleNode.current;
        src.connect(node);
        src.connect(ctx.destination);
        el.currentTime = 0;
        await el.play();
        release.current = () => {
          el.pause();
          src.disconnect();
        };
      }
      setSource(next);
      timer.current = window.setInterval(tick, 250);
    } catch {
      stop();
      setError("errorMic");
    }
  }

  function stop() {
    release.current?.();
    release.current = null;
    clearInterval(timer.current);
    setSource(null);
    if (meter.current) meter.current.style.transform = "scaleX(0)";
    // Cierra lo que quedó en el búfer.
    const b = live.current;
    for (const t of b.tracks) if (t.speech) close(t);
    tick();
    if (b.rec.length) {
      setRecording({
        url: URL.createObjectURL(wav(b.rec)),
        seconds: +(b.tracks[0].total / RATE).toFixed(2),
        mode: b.mode,
      });
      b.rec = [];
    }
  }

  function seek(t: number) {
    if (!player.current) return;
    player.current.currentTime = t;
    player.current.play();
  }

  const words = finals.reduce((n, line) => n + line.words.length, 0);
  const exportHref =
    recording &&
    `data:application/json;charset=utf-8,${encodeURIComponent(
      JSON.stringify(
        {
          model: "parakeet-tdt-0.6b-v3-redux",
          sampleRate: RATE,
          duration: recording.seconds,
          diarization: recording.mode,
          // En modo por canal las frases llegan por pista; se exportan en orden de tiempo.
          analysis: triageResult === "running" ? null : triageResult,
          segments: finals
            .map(({ label, start, end, text, words }, i) => ({
              speaker: label || null,
              start,
              end,
              sentiment: sentiments[i] ?? null,
              text,
              words,
            }))
            .toSorted((a, b) => a.start - b.start),
        },
        null,
        2
      )
    )}`;
  const speakerLoading = mode === "voice" && speakerModel !== "ready";

  return (
    <div
      ref={card}
      tabIndex={-1}
      className="w-full max-w-2xl rounded-lg border border-border bg-card p-6 text-left outline-hidden"
    >
      {/* biome-ignore lint/a11y/useMediaCaption: el propio demo transcribe este audio en pantalla. */}
      <audio ref={sampleEl} src={s.sampleSrc} preload="none" onEnded={stop} />
      {phase === "idle" && (
        <div className="flex flex-col items-center gap-3 py-6 text-center">
          <Button size="lg" onClick={activate}>
            {s.activate}
          </Button>
          <p className="text-sm text-muted-foreground">{s.activateNote}</p>
        </div>
      )}
      {phase === "loading" && (
        <div className="flex flex-col gap-3 py-6" role="status">
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            {progress < 100 ? `${s.downloading} ${Math.round(progress)} %` : s.preparing}
          </p>
          <Progress value={progress} aria-label={s.downloading} />
        </div>
      )}
      {phase === "ready" && (
        <div className="flex flex-col gap-4">
          <DiarizationMode value={mode} onChange={chooseMode} disabled={!!source} />
          {speakerLoading && (
            <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              {s.downloadingSpeaker} {Math.round(progress)} %
            </p>
          )}
          <div className="flex flex-col gap-2">
            <h2 className="text-sm font-medium">{s.analysisTitle}</h2>
            {analysis === "off" && (
              <Button variant="outline" size="sm" className="self-start" onClick={enableAnalysis}>
                <Sparkles />
                {s.analysisEnable}
              </Button>
            )}
            {analysis === "loading" && (
              <div className="flex flex-col gap-2" role="status">
                <p className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  {analysisProgress < 100
                    ? `${s.analysisDownloading} ${Math.round(analysisProgress)} %`
                    : s.preparing}
                </p>
                <Progress value={analysisProgress} aria-label={s.analysisDownloading} />
              </div>
            )}
            <p className="flex items-start gap-2 text-sm text-muted-foreground">
              {analysis === "ready" && (
                <CircleCheck
                  className="mt-0.5 size-4 shrink-0 text-emerald-700 dark:text-emerald-400"
                  aria-hidden="true"
                />
              )}
              {analysis === "ready" ? s.analysisReady : s.analysisNote}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {source ? (
              <Button variant="destructive" onClick={stop}>
                <Square />
                {s.stop}
              </Button>
            ) : (
              <>
                <Button
                  onClick={() => start("mic")}
                  disabled={speakerLoading || mode === "channel"}
                >
                  <Mic />
                  {s.mic}
                </Button>
                <Button variant="outline" onClick={() => start("sample")} disabled={speakerLoading}>
                  <Play />
                  {s.sample}
                </Button>
              </>
            )}
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-secondary" aria-hidden="true">
            <div ref={meter} className="h-full origin-left scale-x-0 bg-primary" />
          </div>
          <div
            ref={scroller}
            className="h-64 space-y-2 overflow-y-auto rounded-md border border-border bg-background p-4 leading-relaxed sm:h-80"
            // role="log" ya implica aria-live="polite": anuncia solo lo que se agrega.
            role="log"
            aria-label={s.transcript}
            // Con teclado se puede recorrer el texto aunque la sesión siga en curso.
            // biome-ignore lint/a11y/noNoninteractiveTabindex: región con scroll, debe poder enfocarse para desplazarla con teclado.
            tabIndex={0}
          >
            {finals.map((line, i) => (
              <TranscriptLine
                // biome-ignore lint/suspicious/noArrayIndexKey: lista que solo crece al final.
                key={i}
                line={line}
                sentiment={sentiments[i]}
                onSeek={recording ? seek : undefined}
              />
            ))}
            {partials.map(
              (text, i) =>
                text && (
                  // biome-ignore lint/suspicious/noArrayIndexKey: una entrada fija por pista de audio.
                  <p key={i} className="text-muted-foreground">
                    {text}
                  </p>
                )
            )}
            {!finals.length && !partials.some(Boolean) && (
              <p className="text-muted-foreground">{source ? s.listening : s.placeholder}</p>
            )}
          </div>
          {recording && exportHref && (
            <div className="flex flex-col gap-2">
              {/* biome-ignore lint/a11y/useMediaCaption: la transcripción de este audio está justo arriba. */}
              <audio
                ref={player}
                src={recording.url}
                controls
                className="w-full"
                aria-label={s.recordingLabel}
              />
              <p className="text-sm text-muted-foreground">{s.seekHint}</p>
              <div className="flex flex-wrap gap-2">
                <Button asChild variant="outline" size="sm">
                  <a href={recording.url} download="audio.wav">
                    <Download />
                    {s.exportAudio}
                  </a>
                </Button>
                <Button asChild variant="outline" size="sm">
                  <a href={exportHref} download={s.exportFile}>
                    <Download />
                    {s.exportJson}
                  </a>
                </Button>
              </div>
            </div>
          )}
          {analysis === "ready" && !source && finals.length > 0 && (
            <TriagePanel
              result={triageResult}
              onRun={runTriage}
              // Mientras quede una frase por cerrar, el triaje saldría incompleto.
              disabled={partials.some(Boolean)}
            />
          )}
          <div className="grid grid-cols-3 gap-3 text-center">
            {[
              [words, s.words],
              [speed ? `×${speed.toFixed(1)}` : "—", s.speed],
              [0, s.sent],
            ].map(([value, label]) => (
              <div key={label} className="rounded-md border border-border p-3">
                <p className="text-2xl font-semibold tabular-nums">{value}</p>
                <p className="text-xs text-muted-foreground">{label}</p>
              </div>
            ))}
          </div>
        </div>
      )}
      {error && (
        <p className="mt-4 text-sm text-red-700 dark:text-red-400" role="alert">
          {s[error]}
        </p>
      )}
    </div>
  );
}
