"use client";

import { Loader2, Mic, Play, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useI18n } from "@/lib/i18n-context";
import type { WorkerIn, WorkerOut } from "./speech-worker";

const RATE = 16000;
// shortcut: VAD por energía con umbral fijo; pasar a silero si el ruido de fondo corta mal las frases.
const VOICE_RMS = 0.01;
const SILENCE = RATE * 0.7; // pausa que cierra una frase
const MAX_S = 12; // frase más larga antes de forzar un corte
const KEEP_S = 1.5; // cola que un corte forzado no da por final: puede cambiar con más contexto
const PREROLL = RATE * 0.3; // audio previo a la voz, para no cortar el inicio de la primera palabra

const WORKLET = `registerProcessor("pcm", class extends AudioWorkletProcessor {
  process(inputs) { const ch = inputs[0][0]; if (ch) this.port.postMessage(ch.slice()); return true; }
});`;

type Source = "mic" | "sample";

// El modelo a veces pega el signo de apertura a la palabra anterior ("cliente,¿en qué").
const tidy = (text: string) => text.replace(/(\S)([¿¡])/g, "$1 $2");

export function SpeechDemo() {
  const { t } = useI18n();
  const s = t.speech;
  const [phase, setPhase] = useState<"idle" | "loading" | "ready">("idle");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<"errorModel" | "errorMic" | null>(null);
  const [source, setSource] = useState<Source | null>(null);
  const [finals, setFinals] = useState<string[]>([]);
  const [partial, setPartial] = useState("");
  const [speed, setSpeed] = useState<number | null>(null);

  const worker = useRef<Worker | null>(null);
  const audio = useRef<{ ctx: AudioContext; node: AudioWorkletNode } | null>(null);
  const sampleEl = useRef<HTMLAudioElement>(null);
  const sampleNode = useRef<MediaElementAudioSourceNode | null>(null);
  const meter = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const release = useRef<(() => void) | null>(null);
  const timer = useRef(0);
  // Frase en curso: se retranscribe completa en cada pasada hasta que una pausa la cierra.
  const live = useRef({
    chunks: [] as Float32Array[],
    len: 0,
    speech: false,
    quiet: 0, // muestras seguidas sin voz
    sentLen: 0,
    done: [] as Float32Array[][], // frases cerradas en espera de su pasada final
    pending: null as null | {
      mode: "all" | "cut" | "partial" | "drop";
      len: number;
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

  // biome-ignore lint/correctness/useExhaustiveDependencies: baja al final cada vez que cambia el texto.
  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight });
  }, [finals, partial]);

  // Las frases se cierran al ritmo del audio y no del worker: una pasada lenta no fusiona dos turnos.
  function close() {
    const b = live.current;
    b.done.push(b.chunks);
    Object.assign(b, { chunks: [], len: 0, speech: false, quiet: 0, sentLen: 0 });
  }

  function onChunk(ch: Float32Array) {
    const b = live.current;
    let sum = 0;
    for (const v of ch) sum += v * v;
    const rms = Math.sqrt(sum / ch.length);
    if (meter.current) meter.current.style.transform = `scaleX(${Math.min(1, rms * 8)})`;
    if (rms > VOICE_RMS) {
      b.speech = true;
      b.quiet = 0;
    } else b.quiet += ch.length;
    b.chunks.push(ch);
    b.len += ch.length;
    if (b.speech && b.quiet >= SILENCE) close();
    while (!b.speech && b.len - b.chunks[0]?.length >= PREROLL)
      b.len -= b.chunks.shift()?.length ?? 0;
  }

  function tick() {
    const b = live.current;
    if (b.pending) return;
    const closed = b.done.shift();
    const long = b.len > MAX_S * RATE;
    if (!closed && (!b.speech || (!long && b.len - b.sentLen < RATE / 2))) return;
    const chunks = closed ?? b.chunks;
    const pcm = new Float32Array(chunks.reduce((n, c) => n + c.length, 0));
    let offset = 0;
    for (const c of chunks) {
      pcm.set(c, offset);
      offset += c.length;
    }
    b.pending = { mode: closed ? "all" : long ? "cut" : "partial", len: pcm.length, chunks };
    if (!closed) b.sentLen = b.len;
    worker.current?.postMessage({ type: "transcribe", pcm } satisfies WorkerIn, [pcm.buffer]);
  }

  function onResult({ text, words, ms }: Extract<WorkerOut, { type: "result" }>) {
    const b = live.current;
    const sent = b.pending;
    if (!sent) return;
    b.pending = null;
    if (sent.mode === "drop") return;
    const seconds = sent.len / RATE;
    setSpeed(seconds / (ms / 1000));
    if (sent.mode === "all") {
      if (text) setFinals((f) => [...f, tidy(text)]);
      setPartial("");
    } else if (sent.mode === "partial" || sent.chunks !== b.chunks) {
      // También un corte cuya frase se cerró mientras tanto: su pasada final ya viene en cola.
      setPartial(tidy(text));
    } else {
      // Corte forzado: se dan por finales las palabras con contexto suficiente y el resto sigue en curso.
      const last = words.findLastIndex((w) => w.end < seconds - KEEP_S);
      const join = (ws: typeof words) => tidy(ws.map((w) => w.text).join(" "));
      if (last >= 0) setFinals((f) => [...f, join(words.slice(0, last + 1))]);
      setPartial(join(words.slice(last + 1)));
      let drop = (last >= 0 ? words[last].end : seconds - 2 * KEEP_S) * RATE;
      while (b.chunks.length && b.chunks[0].length <= drop) {
        drop -= b.chunks[0].length;
        b.len -= b.chunks.shift()?.length ?? 0;
      }
      b.sentLen = 0;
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
      else if (data.type === "result") onResult(data);
      else fail();
    };
    w.postMessage({ type: "load" } satisfies WorkerIn);
    worker.current = w;
  }

  async function start(next: Source) {
    setError(null);
    setFinals([]);
    setPartial("");
    // Una pasada de la sesión anterior aún en vuelo no debe escribir en la transcripción nueva.
    if (live.current.pending) live.current.pending.mode = "drop";
    Object.assign(live.current, {
      chunks: [],
      len: 0,
      speech: false,
      quiet: 0,
      sentLen: 0,
      done: [],
    });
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
    if (live.current.speech) close();
    tick();
  }

  const words = finals.join(" ").split(/\s+/).filter(Boolean).length;

  return (
    <div className="w-full max-w-2xl rounded-lg border border-border bg-card p-6 text-left">
      {/* biome-ignore lint/a11y/useMediaCaption: el propio demo transcribe este audio en pantalla. */}
      <audio ref={sampleEl} src="/audio/llamada-ejemplo.m4a" preload="none" onEnded={stop} />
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
            <Loader2 className="size-4 animate-spin" />
            {progress < 100 ? `${s.downloading} ${Math.round(progress)} %` : s.preparing}
          </p>
          <Progress value={progress} aria-label={s.downloading} />
        </div>
      )}
      {phase === "ready" && (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap gap-2">
            {source ? (
              <Button variant="destructive" onClick={stop}>
                <Square />
                {s.stop}
              </Button>
            ) : (
              <>
                <Button onClick={() => start("mic")}>
                  <Mic />
                  {s.mic}
                </Button>
                <Button variant="outline" onClick={() => start("sample")}>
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
            className="h-64 space-y-2 overflow-y-auto rounded-md border border-border bg-background p-4 leading-relaxed"
            aria-live="polite"
          >
            {finals.map((line, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: lista que solo crece al final.
              <p key={i}>{line}</p>
            ))}
            {partial && <p className="text-muted-foreground">{partial}</p>}
            {!finals.length && !partial && (
              <p className="text-muted-foreground">{source ? s.listening : s.placeholder}</p>
            )}
          </div>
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
        <p className="mt-4 text-sm text-destructive" role="alert">
          {s[error]}
        </p>
      )}
    </div>
  );
}
