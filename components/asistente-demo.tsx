"use client";

import { renderMarkdown } from "@a2ui/markdown-it";
import { A2uiSurface, MarkdownContext } from "@a2ui/react";
import { MessageProcessor } from "@a2ui/web_core";
import { basicCatalog } from "@a2ui/web_core/catalogs/basic/v1";
import {
  AudioLines,
  FileText,
  Loader2,
  Mic,
  Send,
  Square,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import { type CSSProperties, type FormEvent, useEffect, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { record, toPcm } from "@/lib/asistente/audio";
import { assistant, type Doc, MODELS } from "@/lib/asistente/backend";
import type { ReaderId } from "@/lib/asistente/read-file";
import { fill } from "@/lib/asistente/text";
import { useI18n } from "@/lib/i18n-context";
import { track } from "@/lib/track";
import type { Translations } from "@/lib/translations";

type Texts = Translations["asistente"];
/** `messages`: lo que el asistente le entregó a A2UI, tal cual, para poder mostrarlo. */
type Answered = { surface: string; question: string; ms: number; messages: unknown[] };
/** Ejecuta una operación mostrando su avance, su resultado o su error; devuelve si terminó bien. */
type Run = (label: string, done: string, work: () => Promise<void> | void) => Promise<boolean>;

/** Error cuyo mensaje ya está en el idioma del visitante. */
class Shown extends Error {}

function explain(e: unknown, a: Texts) {
  if (e instanceof Shown) return e.message;
  const code = e instanceof Error ? e.message : "";
  if (code in a.errors) return a.errors[code as keyof Texts["errors"]];
  console.error(e);
  return a.errors.other;
}

// Las respuestas las dibuja A2UI con sus propios componentes: se les pasan los colores del sitio.
const A2UI_THEME = {
  "--a2ui-color-background": "hsl(var(--background))",
  "--a2ui-color-on-background": "hsl(var(--foreground))",
  "--a2ui-color-surface": "hsl(var(--card))",
  "--a2ui-color-on-surface": "hsl(var(--card-foreground))",
  "--a2ui-color-primary": "hsl(var(--primary))",
  "--a2ui-color-on-primary": "hsl(var(--primary-foreground))",
  "--a2ui-color-secondary": "hsl(var(--secondary))",
  "--a2ui-color-on-secondary": "hsl(var(--secondary-foreground))",
  "--a2ui-color-secondary-hover": "hsl(var(--accent))",
  "--a2ui-color-border": "hsl(var(--border))",
  "--a2ui-text-caption-color": "hsl(var(--muted-foreground))",
  "--a2ui-border-radius": "var(--radius)",
  "--a2ui-font-size": "0.9375rem",
  "--a2ui-font-size-xs": "0.8125rem",
  "--a2ui-card-margin": "0",
  "--a2ui-card-padding": "1rem",
  "--a2ui-card-box-shadow": "none",
  "--a2ui-button-margin": "0",
  "--a2ui-button-border-radius": "calc(var(--radius) - 2px)",
  "--a2ui-list-padding": "0",
} as CSSProperties;

// Embudo del demo en la analítica: solo conteos y el tiempo de carga. Nunca documentos, preguntas ni
// datos del equipo del visitante.
const DEMO = { demo: "asistente" };

// shortcut: heurística sin medir (la memoria que informa Chromium, o una pantalla táctil sin puntero);
// ajustar el umbral cuando haya pruebas en teléfonos reales. Solo avisa, no bloquea.
const looksModest = () =>
  ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 4 ||
  matchMedia("(pointer: coarse) and (hover: none)").matches;

/** Asistente privado de documentos: los modelos se descargan solo cuando el visitante lo activa. */
export function AsistenteDemo() {
  const a = useI18n().t.asistente;
  const [phase, setPhase] = useState<"idle" | "loading" | "ready">("idle");
  const [progress, setProgress] = useState(0);
  const [failed, setFailed] = useState(false);
  // Se decide en el navegador, después de pintar: el servidor no conoce el equipo.
  const [modest, setModest] = useState(false);
  useEffect(() => setModest(looksModest()), []);

  async function activate() {
    setFailed(false);
    setPhase("loading");
    track("demo_activate", DEMO);
    const started = performance.now();
    try {
      await assistant.init((done) => setProgress(100 * done));
      const seconds = String(Math.round((performance.now() - started) / 1000));
      track("demo_ready", { ...DEMO, seconds });
      setPhase("ready");
    } catch (e) {
      console.error(e);
      track("demo_error", DEMO);
      setPhase("idle");
      setFailed(true);
    }
  }

  if (phase === "ready") return <Workspace />;
  return (
    <div className="mx-auto w-full max-w-2xl rounded-lg border border-border bg-card p-6">
      {phase === "idle" ? (
        <div className="flex flex-col items-center gap-3 py-6 text-center">
          <Button size="lg" onClick={activate} aria-describedby="activate-note activate-warning">
            {a.activate}
          </Button>
          <p id="activate-note" className="text-sm text-muted-foreground">
            {a.activateNote}
          </p>
          {modest && (
            <p id="activate-warning" className="text-sm font-medium">
              <TriangleAlert
                className="mr-1.5 inline size-4 align-text-bottom"
                aria-hidden="true"
              />
              {a.modestDevice}
            </p>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-3 py-6" role="status">
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            {progress < 100 ? `${a.downloading} ${Math.round(progress)} %` : a.preparing}
          </p>
          <Progress value={progress} aria-label={a.downloading} />
        </div>
      )}
      {failed && (
        <p className="mt-4 text-sm text-red-700 dark:text-red-400" role="alert">
          {a.errorModel}
        </p>
      )}
    </div>
  );
}

function Workspace() {
  const { t, locale } = useI18n();
  const a = t.asistente;
  const [docs, setDocs] = useState<Doc[]>([]);
  /** Texto de lo que se está haciendo ahora; mientras exista, los formularios esperan. */
  const [busy, setBusy] = useState<string>();
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [answers, setAnswers] = useState<Answered[]>([]);

  // Al activarse, el botón desaparece: el foco pasa al primer texto del demo para no quedar perdido.
  // No al contenedor: con `tabindex` en un bloque que tiene controles, cada clic en un espacio vacío
  // devolvería ahí el punto de partida del tabulador.
  const intro = useRef<HTMLParagraphElement>(null);
  useEffect(() => intro.current?.focus(), []);

  const run: Run = async (label, done, work) => {
    setBusy(label);
    setError("");
    setNotice("");
    try {
      await work();
      setDocs(assistant.docs());
      setNotice(done);
      return true;
    } catch (e) {
      setError(explain(e, a));
      return false;
    } finally {
      setBusy(undefined);
    }
  };

  // Los botones de preguntas sugeridas que dibuja A2UI disparan el evento `ask`.
  const askRef = useRef<(question: string) => void>(() => {});
  const [processor] = useState(
    () =>
      new MessageProcessor([basicCatalog], (action) => {
        if (action.name === "ask" && typeof action.context.question === "string")
          askRef.current(action.context.question);
      })
  );

  const asked = useRef(false);
  const ask = (question: string) =>
    run(a.thinking, "", async () => {
      const surface = `respuesta-${crypto.randomUUID()}`;
      const { messages, ms } = await assistant.ask(question, locale, surface);
      processor.processMessages(messages as Parameters<typeof processor.processMessages>[0]);
      setAnswers((previous) => [{ surface, question, ms, messages }, ...previous]);
      if (!asked.current) track("demo_first_question", DEMO);
      asked.current = true;
    });
  useEffect(() => {
    askRef.current = ask;
  });

  // La respuesta nueva queda arriba y recibe el foco: quien usa lector de pantalla llega directo a ella.
  const newest = useRef<HTMLHeadingElement>(null);
  const newestSurface = answers[0]?.surface;
  useEffect(() => {
    if (newestSurface) newest.current?.focus();
  }, [newestSurface]);

  return (
    <div className="flex flex-col gap-6" style={A2UI_THEME}>
      <div className="rounded-lg border border-border bg-card p-4 text-sm">
        <p ref={intro} tabIndex={-1} className="outline-offset-4">
          {a.privacy}
        </p>
        <p className="mt-2 text-muted-foreground">{a.offline}</p>
        <dl
          className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-xs text-muted-foreground"
          aria-label={a.models}
        >
          {(["llm", "embedder", "asr"] as const).map((key) => (
            <div key={key} className="flex gap-1.5">
              <dt className="font-medium">{a[key]}:</dt>
              <dd>{MODELS[key]}</dd>
            </div>
          ))}
        </dl>
      </div>

      {/* Avance, avisos y errores en un solo lugar, anunciados a los lectores de pantalla. */}
      <div className="min-h-6 text-sm">
        <p role="status" className="flex items-center gap-2">
          {busy && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
          {busy ?? notice}
        </p>
        {error && (
          <p role="alert" className="text-red-700 dark:text-red-400">
            {error}
          </p>
        )}
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <Documents docs={docs} disabled={!!busy} run={run} setBusy={setBusy} setError={setError} />

        <section aria-labelledby="ask-title" className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <h2 id="ask-title" className="text-xl font-semibold">
                {a.ask}
              </h2>
            </CardHeader>
            <CardContent>
              <QuestionForm
                disabled={!!busy}
                run={run}
                setError={setError}
                setNotice={setNotice}
                ask={ask}
              />
            </CardContent>
          </Card>

          <h2 className="text-xl font-semibold">{a.answers}</h2>
          {answers.length === 0 && <p className="text-sm text-muted-foreground">{a.noAnswers}</p>}
          {answers.map((answer, i) => {
            const surface = processor.model.getSurface(answer.surface);
            return (
              <article key={answer.surface} className="flex flex-col gap-3 border-t pt-4">
                <h3
                  ref={i === 0 ? newest : undefined}
                  tabIndex={-1}
                  className="text-lg font-medium outline-offset-4"
                >
                  {answer.question}
                </h3>
                {surface && (
                  // El texto del modelo se trata como markdown y pasa por un saneador antes de mostrarse.
                  <MarkdownContext.Provider value={renderMarkdown}>
                    <A2uiSurface surface={surface} />
                  </MarkdownContext.Provider>
                )}
                <p className="text-xs text-muted-foreground">
                  {fill(a.answeredIn, { seconds: (answer.ms / 1000).toFixed(1) })}
                </p>
                <details className="text-sm">
                  <summary className="cursor-pointer font-medium">{a.viewA2ui}</summary>
                  <p className="mt-2 text-muted-foreground">{a.a2uiHelp}</p>
                  {/* Sin alto máximo: una zona con scroll propio no se alcanza con teclado en todos los navegadores.
                      `wrap-anywhere` y no `break-words`: solo el primero deja que el JSON se angoste en móvil. */}
                  <pre className="mt-2 whitespace-pre-wrap wrap-anywhere rounded-md border bg-muted p-3 text-xs">
                    <code>{JSON.stringify(answer.messages, null, 2)}</code>
                  </pre>
                </details>
              </article>
            );
          })}
        </section>
      </div>
    </div>
  );
}

type QuestionFormProps = {
  disabled: boolean;
  run: Run;
  setError: (text: string) => void;
  setNotice: (text: string) => void;
  ask: (question: string) => Promise<boolean>;
};

/** La pregunta se escribe o se dicta: al dictar se graba, se transcribe y el texto queda en el campo para revisarlo antes de enviar. */
function QuestionForm({ disabled, run, setError, setNotice, ask }: QuestionFormProps) {
  const a = useI18n().t.asistente;
  const field = useRef<HTMLInputElement>(null);
  const [recording, setRecording] = useState<Awaited<ReturnType<typeof record>>>();
  const dictating = useRef(false);
  const live = useRef<Promise<void>>(undefined);

  // shortcut: en vivo se vuelve a transcribir todo lo grabado en cada pasada, así que el texto se
  // atrasa en dictados largos; para eso haría falta un modelo de transcripción en streaming.
  function transcribeLive(soFar: Blob) {
    // Una pasada a la vez: si la anterior no terminó, la siguiente toma el audio más nuevo.
    if (live.current || !dictating.current) return;
    live.current = (async () => {
      try {
        const text = await assistant.transcribe(await toPcm(soFar));
        const input = field.current;
        if (!dictating.current || !input) return;
        input.value = text;
        // El campo muestra siempre lo último que se dijo.
        input.scrollLeft = input.scrollWidth;
      } catch {
        // Todavía no hay voz en lo grabado: la pasada siguiente lo intenta de nuevo.
      } finally {
        live.current = undefined;
      }
    })();
  }

  async function toggle() {
    if (!recording) {
      setError("");
      try {
        setRecording(await record(transcribeLive));
        dictating.current = true;
        setNotice(a.dictating);
      } catch {
        setError(a.noMic);
      }
      return;
    }
    setRecording(undefined);
    dictating.current = false;
    const audio = await recording.stop();
    await run(a.transcribingQuestion, a.dictated, async () => {
      // La pasada en vivo que esté en curso termina antes: el modelo transcribe de a un audio.
      await live.current;
      const pcm = await toPcm(audio).catch(() => Promise.reject(new Shown(a.badAudio)));
      const text = await assistant.transcribe(pcm);
      if (field.current) field.current.value = text;
    });
    // El botón queda deshabilitado mientras se transcribe y pierde el foco: se lleva al campo.
    field.current?.focus();
  }

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    ask(String(new FormData(form).get("question"))).then((ok) => ok && form.reset());
  }

  const active = !!recording;
  return (
    <form onSubmit={submit} className="flex flex-col gap-2">
      <Label htmlFor="question">{a.question}</Label>
      <p id="question-help" className="text-sm text-muted-foreground">
        {a.questionHelp}
      </p>
      <div className="flex gap-2">
        <Input
          ref={field}
          id="question"
          name="question"
          required
          autoComplete="off"
          aria-describedby="question-help"
          // Mientras se dicta, el texto lo escribe la transcripción.
          readOnly={active}
        />
        <Button
          type="button"
          size="icon"
          className="shrink-0"
          variant={active ? "destructive" : "outline"}
          disabled={disabled}
          aria-label={active ? a.stopDictating : a.dictate}
          title={active ? a.stopDictating : a.dictate}
          onClick={toggle}
        >
          {active ? <Square /> : <Mic />}
        </Button>
        <Button type="submit" disabled={disabled || active}>
          <Send />
          {a.ask}
        </Button>
      </div>
    </form>
  );
}

type DocumentsProps = {
  docs: Doc[];
  disabled: boolean;
  run: Run;
  setBusy: (label: string) => void;
  setError: (error: string) => void;
};

const fileName = (file: File) => file.name.replace(/\.[^.]+$/, "");

function Documents({ docs, disabled, run, setBusy, setError }: DocumentsProps) {
  const { t } = useI18n();
  const a = t.asistente;
  const [source, setSource] = useState("text");
  const [engine, setEngine] = useState<ReaderId>("paddle");
  const title = useRef<HTMLInputElement>(null);
  const content = useRef<HTMLTextAreaElement>(null);

  /** Lee los archivos y deja su texto en el campo de contenido, para revisarlo antes de guardar. */
  async function readFiles(files: File[]) {
    if (files.length === 0) return;
    setSource("text");
    const read = await run(a.readingFile, a.fileRead, async () => {
      const { readFile } = await import("@/lib/asistente/read-file");
      for (const file of files) {
        const text = await readFile(file, engine, (page, pages) =>
          setBusy(fill(a.readingPage, { page, pages }))
        ).catch((cause) => {
          console.error(cause);
          throw new Shown(a.badFile);
        });
        if (!text.trim() || !content.current || !title.current) throw new Shown(a.noTextFound);
        // Se agrega al final: un documento fotografiado en varias imágenes se arma de a una.
        content.current.value = [content.current.value.trim(), text.trim()]
          .filter(Boolean)
          .join("\n\n");
        title.current.value ||= fileName(file);
      }
    });
    if (read) content.current?.focus();
  }

  /** Archivos soltados sobre la página: un audio queda listo para transcribir; el resto se lee como texto. */
  function attach(files: File[]) {
    if (disabled || files.length === 0) return;
    // shortcut: de varios audios soltados juntos se toma solo el primero; cada audio es un documento aparte.
    if (!files[0].type.startsWith("audio/")) return void readFiles(files);
    setSource("audio");
    setRecorded(files[0]);
    if (title.current) title.current.value ||= fileName(files[0]);
  }

  const [dragging, setDragging] = useState(false);
  const attachRef = useRef(attach);
  useEffect(() => {
    attachRef.current = attach;
  });
  useEffect(() => {
    const withFiles = (e: DragEvent) => e.dataTransfer?.types.includes("Files") ?? false;
    const over = (e: DragEvent) => {
      if (!withFiles(e)) return;
      e.preventDefault(); // sin esto, al soltar el navegador abriría el archivo en vez de entregarlo
      setDragging(true);
    };
    // `relatedTarget` vacío: el arrastre salió de la ventana, no pasó de un elemento a otro.
    const leave = (e: DragEvent) => e.relatedTarget || setDragging(false);
    const drop = (e: DragEvent) => {
      if (!withFiles(e)) return;
      e.preventDefault();
      setDragging(false);
      attachRef.current([...(e.dataTransfer?.files ?? [])]);
    };
    window.addEventListener("dragover", over);
    window.addEventListener("dragleave", leave);
    window.addEventListener("drop", drop);
    return () => {
      window.removeEventListener("dragover", over);
      window.removeEventListener("dragleave", leave);
      window.removeEventListener("drop", drop);
    };
  }, []);

  const [recorder, setRecorder] = useState<Awaited<ReturnType<typeof record>>>();
  const [recorded, setRecorded] = useState<Blob>();

  async function toggleRecording() {
    if (recorder) {
      setRecorded(await recorder.stop());
      setRecorder(undefined);
      return;
    }
    try {
      setRecorder(await record());
      setRecorded(undefined);
    } catch {
      setError(a.noMic);
    }
  }

  const pcm = (audio: Blob) => toPcm(audio).catch(() => Promise.reject(new Shown(a.badAudio)));

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const name = String(data.get("title"));
    let saved: boolean;
    if (source === "text") {
      saved = await run(a.saving, a.saved, () => assistant.addText(name, String(data.get("text"))));
    } else {
      const audio = recorded ?? (data.get("audio") as File | null);
      if (!audio?.size) return setError(a.needAudio);
      saved = await run(a.transcribing, a.saved, async () =>
        assistant.addAudio(name, await pcm(audio))
      );
    }
    if (saved) {
      form.reset();
      setRecorded(undefined);
    }
  }

  const loadExamples = () =>
    run(a.loadingExamples, a.saved, async () => {
      await assistant.addText(a.exampleText, await (await fetch(a.exampleTextSrc)).text());
      // La misma llamada de ejemplo del demo de speech, en el idioma de la página.
      const call = await (await fetch(t.speech.sampleSrc)).blob();
      await assistant.addAudio(a.exampleAudio, await pcm(call));
    });

  let recordingStatus = "";
  if (recorder) recordingStatus = a.recording;
  else if (recorded instanceof File) recordingStatus = fill(a.attached, { name: recorded.name });
  else if (recorded) recordingStatus = a.recorded;

  return (
    <section aria-labelledby="docs-title">
      {dragging && !disabled && (
        // No recibe eventos del puntero: el arrastre sigue llegando a la página que está debajo.
        <div className="pointer-events-none fixed inset-0 z-50 grid place-items-center border-4 border-dashed border-primary bg-background/85 p-8 text-center text-xl font-medium">
          {a.dropHere}
        </div>
      )}
      <Card>
        <CardHeader>
          <h2 id="docs-title" className="text-xl font-semibold">
            {a.docs}
          </h2>
          <CardDescription>{a.docsHelp}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          <form onSubmit={submit} className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="doc-title">{a.docTitle}</Label>
              <Input ref={title} id="doc-title" name="title" required autoComplete="off" />
            </div>
            <Tabs value={source} onValueChange={setSource}>
              <TabsList aria-label={a.source}>
                <TabsTrigger value="text">
                  <FileText className="mr-2 size-4" aria-hidden="true" />
                  {a.textTab}
                </TabsTrigger>
                <TabsTrigger value="audio">
                  <AudioLines className="mr-2 size-4" aria-hidden="true" />
                  {a.audio}
                </TabsTrigger>
              </TabsList>
              <TabsContent value="text" className="flex flex-col gap-2">
                <p className="text-sm font-medium">{a.fromFile}</p>
                <p id="doc-file-help" className="text-sm text-muted-foreground">
                  {a.fromFileHelp}
                </p>
                <Label htmlFor="doc-engine">{a.engine}</Label>
                <select
                  id="doc-engine"
                  className="h-10 rounded-md border border-input bg-background px-3 text-base md:text-sm"
                  value={engine}
                  onChange={(e) => setEngine(e.target.value as ReaderId)}
                >
                  <option value="paddle">{a.engines.paddle}</option>
                  <option value="tesseract">{a.engines.tesseract}</option>
                </select>
                <Label htmlFor="doc-file">{a.fileToRead}</Label>
                <Input
                  id="doc-file"
                  type="file"
                  multiple
                  accept="image/*,application/pdf,text/plain,.md"
                  aria-describedby="doc-file-help"
                  disabled={disabled}
                  onChange={(e) => {
                    const input = e.currentTarget;
                    // Al terminar se vacía, para poder elegir de nuevo el mismo archivo.
                    readFiles([...(input.files ?? [])]).then(() => {
                      input.value = "";
                    });
                  }}
                />
                <Label htmlFor="doc-text" className="mt-2">
                  {a.content}
                </Label>
                <Textarea ref={content} id="doc-text" name="text" required rows={8} />
              </TabsContent>
              <TabsContent value="audio" className="flex flex-col gap-2">
                <Label htmlFor="doc-audio">{a.file}</Label>
                <p id="doc-audio-help" className="text-sm text-muted-foreground">
                  {a.fileHelp}
                </p>
                <Input
                  id="doc-audio"
                  name="audio"
                  type="file"
                  accept="audio/*"
                  aria-describedby="doc-audio-help"
                />
                <div className="flex flex-wrap items-center gap-3">
                  <Button
                    type="button"
                    variant={recorder ? "destructive" : "outline"}
                    onClick={toggleRecording}
                  >
                    {recorder ? <Square /> : <Mic />}
                    {recorder ? a.stop : a.record}
                  </Button>
                  {recorded && (
                    <Button type="button" variant="ghost" onClick={() => setRecorded(undefined)}>
                      {a.discard}
                    </Button>
                  )}
                  <p role="status" className="text-sm">
                    {recordingStatus}
                  </p>
                </div>
              </TabsContent>
            </Tabs>
            <Button type="submit" disabled={disabled || !!recorder} className="self-start">
              {a.save}
            </Button>
          </form>

          {docs.length === 0 ? (
            <div className="flex flex-col items-start gap-2 border-t pt-4">
              <p className="text-sm text-muted-foreground">{a.empty}</p>
              <Button
                type="button"
                variant="secondary"
                disabled={disabled}
                onClick={loadExamples}
                aria-describedby="examples-help"
              >
                {a.examples}
              </Button>
              <p id="examples-help" className="text-sm text-muted-foreground">
                {a.examplesHelp}
              </p>
            </div>
          ) : (
            <ul className="flex flex-col gap-2 border-t pt-4">
              {docs.map((doc) => (
                <li key={doc.id}>
                  <details className="rounded-md border p-3">
                    <summary className="cursor-pointer font-medium">
                      {doc.title}{" "}
                      <Badge variant="secondary" className="ml-1">
                        {a[doc.kind]}
                      </Badge>{" "}
                      <span className="text-xs font-normal text-muted-foreground">
                        {doc.chunks === 1 ? a.chunksOne : fill(a.chunks, { n: doc.chunks })}
                      </span>
                    </summary>
                    <p className="mt-3 whitespace-pre-wrap text-sm">{doc.text}</p>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="mt-3"
                      disabled={disabled}
                      aria-label={fill(a.removeNamed, { title: doc.title })}
                      onClick={() => run(a.removing, a.removed, () => assistant.remove(doc.id))}
                    >
                      <Trash2 />
                      {a.remove}
                    </Button>
                  </details>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
