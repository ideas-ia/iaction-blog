"use client";

import {
  Check,
  ChevronDown,
  Columns3,
  Download,
  FileCode,
  FileImage,
  Loader2,
  Play,
  Plus,
  ScanSearch,
  ShieldCheck,
  Square,
  Upload,
  X,
} from "lucide-react";
import {
  type Dispatch,
  type ReactNode,
  type RefObject,
  type SetStateAction,
  useEffect,
  useRef,
  useState,
} from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { decodeXml, parseDte } from "@/lib/extractor/dte";
import {
  type Box,
  Cancelled,
  cancelGranite,
  type EngineId,
  hasWebGPU,
  isLoaded,
  runEngine,
} from "@/lib/extractor/engines";
import { type Cell, downloadCsv, downloadXlsx } from "@/lib/extractor/export";
import { detectLabels, extractByLabel, extractFields, type Fields } from "@/lib/extractor/fields";
import { useI18n } from "@/lib/i18n-context";
import type { Locale, Translations } from "@/lib/translations";

const ENGINES: { id: EngineId; name: string; size: string }[] = [
  { id: "tesseract", name: "Tesseract.js", size: "~5 MB" },
  { id: "paddle", name: "PaddleOCR v6", size: "~20 MB" },
  { id: "granite", name: "Granite-Docling 258M", size: "~550 MB" },
];

// "xml": lectura directa del XML del SII, sin motor de OCR.
type SourceId = EngineId | "xml";
const XML_NAME = "XML DTE (SII)";

type Result = {
  status: "idle" | "loading" | "running" | "done" | "error" | "cancelled";
  progress?: number | null;
  text?: string;
  fields?: Fields;
  boxes?: Box[];
  ms?: number;
  downloaded?: boolean;
};

type Expected = Partial<Record<FieldKey, string>>;
/** expected: valores reales, solo en las facturas de ejemplo (para marcar ✓/✗). Los XML no llevan imagen. */
type Doc = { id: number; name: string; blob?: Blob; url?: string; expected?: Expected };
/** Lo que aporta un archivo: sus documentos y, si es XML, sus datos exactos. */
type Read = { docs: Doc[]; exact: Record<number, DocResults> };
type DocResults = Partial<Record<SourceId, Result>>;
let seq = 0;

type FieldKey = keyof Translations["extractor"]["fields"];
/** Campo predefinido (FieldKey) o propio del usuario (id "+etiqueta"). */
type Row = { id: string; label: string; custom?: boolean };
type Suggestion = Row & { value?: string };
type T = Translations["extractor"];
/** Ubicación de uno o más valores sobre la imagen. */
type Mark = Box & { label: string };
type RunProgress = { doc: number; engine: EngineId };

// Facturas ficticias de public/ejemplos/ y sus valores reales ("cuadra" se agrega traducido).
// 1: escaneo limpio · 2: fecha numérica y otro estilo · 3: "foto" girada, gris y algo borrosa.
const FACTURA_1: Expected = {
  tipo: "FACTURA ELECTRONICA",
  folio: "004512",
  emisor: "76.354.771-K",
  receptor: "77.123.456-9",
  fecha: "14-11-2026",
  neto: "$ 484.980",
  iva: "$ 92.146",
  total: "$ 577.126",
};
const SAMPLES: { file: string; expected: Expected }[] = [
  { file: "factura-ejemplo-1.png", expected: FACTURA_1 },
  {
    file: "factura-ejemplo-2.png",
    expected: {
      tipo: "FACTURA ELECTRONICA",
      folio: "001187",
      emisor: "78.912.345-4",
      receptor: "76.543.210-3",
      fecha: "03-12-2026",
      neto: "$ 472.210",
      iva: "$ 89.720",
      total: "$ 561.930",
    },
  },
  {
    file: "factura-ejemplo-3.png",
    expected: {
      tipo: "FACTURA ELECTRONICA",
      folio: "000398",
      emisor: "77.880.120-5",
      receptor: "76.981.432-9",
      fecha: "28-10-2026",
      neto: "$ 374.950",
      iva: "$ 71.241",
      total: "$ 446.191",
    },
  },
  // El XML de la factura 1: mismos datos, leídos sin OCR.
  { file: "factura-ejemplo-1.xml", expected: FACTURA_1 },
];

const clp = (n?: number) => (n === undefined ? undefined : `$ ${n.toLocaleString("es-CL")}`);
const IDLE: Result = { status: "idle" };

const secs = (locale: Locale, ms = 0) =>
  (ms / 1000).toLocaleString(locale === "en" ? "en-US" : "es-CL", { maximumFractionDigits: 1 });

const expectedFor = (t: T, doc?: Doc): Record<string, string> | null =>
  doc?.expected ? { ...doc.expected, cuadra: t.yes } : null;

export function ExtractorDemo({
  t,
  contactHref,
}: {
  t: Translations["extractor"];
  /** Formulario de contacto del sitio con la demo preseleccionada. */
  contactHref: string;
}) {
  const [docs, setDocs] = useState<Doc[]>([]);
  const [currentId, setCurrentId] = useState<number | null>(null);
  const [results, setResults] = useState<Record<number, DocResults>>({});
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<RunProgress | null>(null);
  const [webgpu, setWebgpu] = useState<boolean | null>(null);
  const keys = Object.keys(t.fields) as FieldKey[];
  const [custom, setCustom] = useState<string[]>([]);
  const [selected, setSelected] = useState<string[]>(keys);
  const [newField, setNewField] = useState("");
  const [review, setReview] = useState<Suggestion[] | null>(null);
  const [approved, setApproved] = useState<string[]>([]);
  const [detecting, setDetecting] = useState(false);
  const [rejected, setRejected] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [stopping, setStopping] = useState(false);
  const stop = useRef(false);
  /** Motor cuyas ubicaciones se dibujan sobre la imagen (solo si el modelo las entrega). */
  const [overlay, setOverlay] = useState<EngineId | null>(null);
  const reviewTitle = useRef<HTMLHeadingElement>(null);
  const rows: Row[] = [
    ...keys.map((k) => ({ id: k, label: t.fields[k] })),
    ...custom.map((label) => ({ id: `+${label}`, label, custom: true })),
  ];
  // Filtra solo la vista y el puntaje: las reglas son instantáneas, no hace falta volver a leer.
  const shown = rows.filter((row) => selected.includes(row.id));
  const current = docs.find((d) => d.id === currentId);
  const expected = expectedFor(t, current);

  function addField() {
    const label = newField.trim();
    if (!label) return;
    if (!custom.includes(label)) {
      setCustom([...custom, label]);
      setSelected([...selected, `+${label}`]);
    }
    setNewField("");
  }

  useEffect(() => {
    hasWebGPU().then(setWebgpu);
  }, []);

  useEffect(
    () => () => {
      for (const d of docs) if (d.url) URL.revokeObjectURL(d.url);
    },
    [docs]
  );

  // Al aparecer el panel de revisión, el foco va a su título para que el lector de pantalla lo anuncie.
  useEffect(() => {
    if (review) reviewTitle.current?.focus();
  }, [review]);

  async function pick(files: File[], expected: Expected[] = []) {
    if (busy || !files.length) return;
    setBusy(true);
    setPreparing(true);
    const next: Doc[] = [];
    const exact: Record<number, DocResults> = {};
    let skipped = 0;
    for (const [i, file] of files.entries()) {
      const read = await readFile(file, t, expected[i]).catch((e) => {
        console.error(`[extractor] ${file.name}`, e);
        return null;
      });
      if (!read) skipped++;
      next.push(...(read?.docs ?? []));
      Object.assign(exact, read?.exact);
    }
    setRejected(skipped > 0);
    setPreparing(false);
    setBusy(false);
    if (!next.length) return;
    setDocs(next);
    setCurrentId(next[0].id);
    setResults(exact);
  }

  const update = (doc: number, id: SourceId, r: Partial<Result>) =>
    setResults((prev) => ({
      ...prev,
      [doc]: { ...prev[doc], [id]: { ...prev[doc]?.[id], ...r } as Result },
    }));

  async function run(doc: Doc, id: EngineId) {
    if (!doc.blob) return;
    const set = (r: Partial<Result>) => update(doc.id, id, r);
    set({
      status: "loading",
      progress: null,
      text: undefined,
      fields: undefined,
      boxes: undefined,
    });
    let start = 0;
    const downloaded = !isLoaded(id);
    try {
      const { text, boxes } = await runEngine(id, doc.blob, {
        onProgress: (p) => {
          if (p === null) {
            start = performance.now();
            set({ status: "running" });
          } else {
            set({ progress: p });
          }
        },
        onPartial: (partial) => set({ text: partial }),
      });
      // Granite interrumpido devuelve lo que alcanzó a leer: se muestra, pero no se puntúa como completo.
      if (stop.current && id === "granite") return set({ status: "cancelled", text });
      set({
        status: "done",
        text,
        fields: extractFields(text),
        boxes,
        ms: performance.now() - start,
        downloaded,
      });
      return text;
    } catch (e) {
      if (e instanceof Cancelled) return set({ status: "cancelled" });
      console.error(`[extractor] ${id}`, e);
      set({ status: "error" });
    }
  }

  // Paso opcional: una lectura rápida (Preciso) del documento actual propone los campos a aprobar.
  async function detect() {
    if (!current) return;
    setBusy(true);
    setDetecting(true);
    // Un XML ya trae el texto exacto: no hace falta leerlo con OCR.
    const text = current.url ? await run(current, "paddle") : results[current.id]?.xml?.text;
    setDetecting(false);
    setBusy(false);
    if (text === undefined) return;
    const base = values(extractFields(text), t);
    const found: Suggestion[] = [
      ...keys
        .filter((k) => base[k] !== undefined)
        .map((k) => ({ id: k, label: t.fields[k], value: base[k] })),
      ...detectLabels(text).map((label) => ({
        id: `+${label}`,
        label,
        value: extractByLabel(text, label),
        custom: true,
      })),
    ];
    setReview(found);
    setApproved(found.map((f) => f.id));
  }

  function approve() {
    if (!review || !approved.length) return;
    setCustom(review.filter((f) => f.custom && approved.includes(f.id)).map((f) => f.label));
    setSelected(approved);
    setReview(null);
    runMany(available);
  }

  async function runMany(ids: EngineId[]) {
    setBusy(true);
    stop.current = false;
    // En serie (motor por motor, documento por documento): comparten CPU/GPU y los tiempos son comparables.
    outer: for (const id of ids) {
      for (const [i, doc] of images.entries()) {
        if (stop.current) break outer;
        setProgress({ doc: i + 1, engine: id });
        await run(doc, id);
      }
    }
    setProgress(null);
    setStopping(false);
    setBusy(false);
  }

  function cancel() {
    stop.current = true;
    setStopping(true);
    cancelGranite();
  }

  // Una fila por documento y motor.
  function table(): Cell[][] {
    const header: Cell[] = [t.cols.doc, t.cols.engine, t.cols.model, t.cols.seconds];
    header.push(...shown.map((row) => row.label));
    const graded = docs.some((d) => d.expected);
    if (graded) header.push(t.cols.correct);
    const body = docs.flatMap((doc) =>
      SOURCES.flatMap((source) =>
        exportRow(doc, source, results[doc.id]?.[source.id], shown, t, graded)
      )
    );
    return [header, ...body];
  }

  const exportName = (ext: string) =>
    `extractor-iaction-${new Date().toLocaleDateString("sv-SE")}.${ext}`;
  const hasResults = docs.some((d) =>
    Object.values(results[d.id] ?? {}).some((r) => r?.status === "done")
  );

  const available = ENGINES.filter((e) => e.id !== "granite" || webgpu).map((e) => e.id);
  const images = docs.filter((d) => d.url);

  const marks = overlay && current?.url ? marksFor(shown, results[current.id]?.[overlay], t) : null;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <DocStep
        t={t}
        busy={busy}
        docs={docs}
        current={current}
        marks={marks}
        overlay={overlay}
        preparing={preparing}
        rejected={rejected}
        onPick={pick}
        onSelect={setCurrentId}
      />

      <div className="flex flex-col gap-4">
        <section aria-labelledby="step-fields">
          <Collapsible>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <StepTitle n={2} id="step-fields">
                {t.pickFields}
              </StepTitle>
              <div className="flex items-center gap-1 text-sm text-muted-foreground">
                <span>
                  {shown.length} {t.selected}
                </span>
                <CollapsibleTrigger asChild>
                  <Button variant="ghost" size="sm" className="group text-primary">
                    {t.customize}
                    <ChevronDown
                      className="transition-transform group-data-[state=open]:rotate-180"
                      aria-hidden="true"
                    />
                  </Button>
                </CollapsibleTrigger>
              </div>
            </div>
            <CollapsibleContent className="mt-3 rounded-lg border border-border bg-card p-4">
              <ToggleGroup
                type="multiple"
                aria-label={t.pickFields}
                variant="outline"
                size="sm"
                value={selected}
                onValueChange={(v) => {
                  if (!v.length) return;
                  setSelected(v);
                  // Desmarcar un campo propio lo quita: se vuelve a agregar escribiéndolo.
                  setCustom((c) => c.filter((label) => v.includes(`+${label}`)));
                }}
                className="flex-wrap justify-start"
              >
                {rows.map((row) => (
                  <ToggleGroupItem
                    key={row.id}
                    value={row.id}
                    aria-label={row.custom ? `${t.remove} ${row.label}` : undefined}
                    className="data-[state=on]:border-primary data-[state=on]:text-primary"
                  >
                    {/* El ✓ marca la selección sin depender solo del color. */}
                    {!row.custom && selected.includes(row.id) && <Check aria-hidden="true" />}
                    {row.label}
                    {row.custom && <X aria-hidden="true" />}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
              <form
                className="mt-3 flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  addField();
                }}
              >
                <Input
                  value={newField}
                  onChange={(e) => setNewField(e.target.value)}
                  placeholder={t.customPlaceholder}
                  aria-label={t.customLabel}
                  maxLength={40}
                  className="h-9"
                />
                <Button type="submit" variant="outline" size="sm" disabled={!newField.trim()}>
                  <Plus aria-hidden="true" />
                  {t.add}
                </Button>
              </form>
              <p className="mt-2 text-xs text-muted-foreground">{t.customHint}</p>
              {current && <DetectHint t={t} busy={busy} detecting={detecting} onDetect={detect} />}
            </CollapsibleContent>
          </Collapsible>
        </section>
        {review && (
          <ReviewPanel
            t={t}
            review={review}
            approved={approved}
            setApproved={setApproved}
            busy={busy}
            titleRef={reviewTitle}
            onApprove={approve}
            onCancel={() => setReview(null)}
          />
        )}
        <section aria-labelledby="step-compare" className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <StepTitle n={3} id="step-compare">
              {t.stepCompare}
            </StepTitle>
            {/* Exportar aparece cuando hay algo que exportar, en vez de mostrarse deshabilitado. */}
            {hasResults && (
              <span className="flex items-center gap-2 text-sm text-muted-foreground">
                {t.export}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => downloadXlsx(table(), exportName("xlsx"))}
                >
                  <Download aria-hidden="true" />
                  Excel
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => downloadCsv(table(), exportName("csv"))}
                >
                  <Download aria-hidden="true" />
                  CSV
                </Button>
              </span>
            )}
          </div>
          <RunControls
            t={t}
            progress={progress}
            stopping={stopping}
            busy={busy}
            images={images.length}
            hasDocs={docs.length > 0}
            onCancel={cancel}
            onRun={() => runMany(available)}
          />
          {hasResults && !busy && (
            <aside
              aria-labelledby="results-cta"
              className="flex flex-col gap-3 rounded-lg border border-primary/40 bg-primary/5 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <p id="results-cta" className="font-medium text-foreground">
                  {t.resultsCta.title}
                </p>
                <p className="text-sm text-muted-foreground">{t.resultsCta.text}</p>
              </div>
              <Button asChild variant="outline" className="shrink-0">
                <a href={contactHref}>{t.cta}</a>
              </Button>
            </aside>
          )}
          {docs.length > 1 && hasResults && (
            <SummaryTable
              t={t}
              docs={docs}
              results={results}
              shown={shown}
              currentId={currentId}
              onSelect={setCurrentId}
            />
          )}
          {(current && !current.url
            ? [{ id: "xml" as const, name: XML_NAME, size: "" }]
            : ENGINES
          ).map(({ id, name, size }) => (
            <EngineCard
              key={id}
              t={t}
              id={id}
              name={name}
              size={size}
              r={(currentId !== null && results[currentId]?.[id]) || IDLE}
              shown={shown}
              expected={expected}
              webgpu={webgpu}
              hasImages={images.length > 0}
              busy={busy}
              overlay={overlay === id}
              onOverlay={(engine) => setOverlay(overlay === engine ? null : engine)}
              onRun={(engine) => runMany([engine])}
            />
          ))}
        </section>
      </div>
    </div>
  );
}

// Paso 1: el recuadro de carga con la vista previa, las miniaturas de los documentos y los ejemplos.
function DocStep(props: {
  t: T;
  busy: boolean;
  docs: Doc[];
  current?: Doc;
  marks: Mark[] | null;
  overlay: EngineId | null;
  preparing: boolean;
  rejected: boolean;
  onPick: (files: File[], expected?: Expected[]) => void;
  onSelect: (id: number) => void;
}) {
  const { t, busy, docs, current, marks, overlay, preparing, rejected } = props;
  const [dragging, setDragging] = useState(false);
  return (
    <section
      aria-labelledby="step-doc"
      className="flex flex-col gap-4 lg:sticky lg:top-6 lg:self-start"
    >
      <StepTitle n={1} id="step-doc">
        {t.stepDoc}
      </StepTitle>
      <label
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={(e) => {
          // Pasar sobre la imagen o el texto hijo también dispara dragleave: solo cuenta salir del recuadro.
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          props.onPick([...e.dataTransfer.files]);
        }}
        className={`flex flex-col items-center justify-center gap-2 overflow-hidden rounded-lg border border-dashed bg-card p-4 text-center transition-colors focus-within:border-primary focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 focus-within:ring-offset-background ${busy ? "cursor-not-allowed opacity-70" : "cursor-pointer hover:border-primary"} ${dragging ? "border-primary bg-primary/5" : "border-border"} ${current ? "" : "min-h-56"}`}
      >
        <input
          type="file"
          accept="image/*,application/pdf,.pdf,.xml,text/xml,application/xml"
          multiple
          className="sr-only"
          disabled={busy}
          onChange={(e) => props.onPick([...(e.target.files ?? [])])}
        />
        <DropContent t={t} doc={current} marks={marks} overlay={overlay} />
      </label>
      <p role="status" className="text-sm text-foreground empty:hidden">
        {preparing ? t.preparing : rejected ? t.skipped : null}
      </p>
      {docs.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {docs.map((doc) => (
            <button
              key={doc.id}
              type="button"
              title={doc.name}
              aria-label={doc.name}
              aria-pressed={doc.id === current?.id}
              onClick={() => props.onSelect(doc.id)}
              className={`m-0.5 h-16 w-14 shrink-0 overflow-hidden rounded border bg-card transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background ${doc.id === current?.id ? "border-primary ring-2 ring-primary" : "border-border hover:border-primary/60"}`}
            >
              {doc.url ? (
                // biome-ignore lint/performance/noImgElement: blob local del usuario
                <img src={doc.url} alt="" className="h-full w-full object-cover" />
              ) : (
                <FileCode className="mx-auto h-6 w-6 text-primary" aria-hidden="true" />
              )}
            </button>
          ))}
        </div>
      )}
      {/* Sin documento, los ejemplos son la acción principal: casi nadie tiene una factura a mano. */}
      <Button
        variant={docs.length ? "outline" : "default"}
        size={docs.length ? "default" : "lg"}
        disabled={busy}
        onClick={async () =>
          props.onPick(
            await Promise.all(
              SAMPLES.map(async ({ file }) => {
                const blob = await (await fetch(`/ejemplos/${file}`)).blob();
                return new File([blob], file, { type: blob.type });
              })
            ),
            SAMPLES.map((s) => s.expected)
          )
        }
      >
        <FileImage aria-hidden="true" />
        {t.sample}
      </Button>
      <p className="flex items-start gap-2 text-sm text-muted-foreground">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
        {t.privacy}
      </p>
    </section>
  );
}

// Contenido del recuadro de carga: la invitación a subir, el aviso de XML o la imagen con sus marcas.
function DropContent(props: { t: T; doc?: Doc; marks: Mark[] | null; overlay: EngineId | null }) {
  const { t, doc, marks, overlay } = props;
  if (!doc)
    return (
      <>
        <Upload className="h-8 w-8 text-primary" aria-hidden="true" />
        <span className="font-medium text-foreground">{t.upload}</span>
        <span className="text-sm text-muted-foreground">{t.uploadHint}</span>
      </>
    );
  if (!doc.url)
    return (
      <>
        <FileCode className="h-10 w-10 text-primary" aria-hidden="true" />
        <span className="font-medium text-foreground">{doc.name}</span>
        <span className="max-w-xs text-sm text-muted-foreground">{t.xml.preview}</span>
        <span className="text-sm text-muted-foreground">{t.change}</span>
      </>
    );
  return (
    <>
      <span className="relative inline-block max-w-full">
        {/* biome-ignore lint/performance/noImgElement: blob local del usuario, no pasa por next/image */}
        <img
          src={doc.url}
          alt={`${t.preview}: ${doc.name}`}
          className="block max-h-[28rem] w-auto max-w-full rounded"
        />
        {/* Decorativo: los mismos valores se listan en la tarjeta del motor. */}
        {marks?.map((m) => (
          <span
            key={m.label}
            aria-hidden="true"
            className="absolute rounded-sm border-2 border-primary bg-primary/10"
            style={{
              left: `${m.x * 100}%`,
              top: `${m.y * 100}%`,
              width: `${m.w * 100}%`,
              height: `${m.h * 100}%`,
            }}
          >
            <span className="absolute bottom-full left-0 whitespace-nowrap rounded-sm bg-primary/80 px-1 text-[10px] font-medium leading-4 text-primary-foreground">
              {m.label}
            </span>
          </span>
        ))}
      </span>
      {overlay && marks && (
        <span className="text-sm text-foreground">
          {t.engines[overlay].tag}: {marks.reduce((n, m) => n + m.label.split(" · ").length, 0)}{" "}
          {t.located}
        </span>
      )}
      <span className="text-sm text-muted-foreground">{t.change}</span>
    </>
  );
}

// Paso opcional dentro de "Personalizar": proponer los campos a partir del documento actual.
function DetectHint(props: { t: T; busy: boolean; detecting: boolean; onDetect: () => void }) {
  const { t, busy, detecting } = props;
  return (
    <p className="mt-3 flex flex-wrap items-center gap-x-2 border-t border-border pt-3 text-sm text-muted-foreground">
      {t.detectHint}
      <Button variant="outline" size="sm" disabled={busy} onClick={props.onDetect}>
        {detecting ? (
          <Loader2 className="animate-spin" aria-hidden="true" />
        ) : (
          <ScanSearch aria-hidden="true" />
        )}
        {detecting ? t.detecting : t.detect}
      </Button>
    </p>
  );
}

// Campos detectados en el documento, para aprobar cuáles se extraen.
function ReviewPanel(props: {
  t: T;
  review: Suggestion[];
  approved: string[];
  setApproved: Dispatch<SetStateAction<string[]>>;
  busy: boolean;
  titleRef: RefObject<HTMLHeadingElement | null>;
  onApprove: () => void;
  onCancel: () => void;
}) {
  const { t, review, approved, setApproved, busy } = props;
  return (
    <section
      aria-labelledby="review-title"
      className="rounded-lg border border-primary/40 bg-primary/5 p-4"
    >
      <h3
        id="review-title"
        ref={props.titleRef}
        tabIndex={-1}
        className="font-display text-base font-semibold text-foreground focus:outline-none"
      >
        {t.reviewTitle}
      </h3>
      <p className="text-sm text-muted-foreground">{t.reviewHint}</p>
      {review.length ? (
        <ul className="mt-3 grid gap-2">
          {review.map((f) => (
            <li key={f.id} className="flex items-start gap-2 text-sm">
              <Checkbox
                id={`review-${f.id}`}
                className="mt-0.5"
                checked={approved.includes(f.id)}
                onCheckedChange={(on) =>
                  setApproved((a) => (on ? [...a, f.id] : a.filter((x) => x !== f.id)))
                }
              />
              <label htmlFor={`review-${f.id}`} className="flex flex-wrap gap-x-2">
                <span className="text-foreground">{f.label}</span>
                <span className="text-muted-foreground">{f.value}</span>
              </label>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-muted-foreground">{t.nothing}</p>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <Button disabled={!approved.length || busy} onClick={props.onApprove}>
          <Check aria-hidden="true" />
          {t.approve}
        </Button>
        <Button variant="ghost" onClick={props.onCancel}>
          {t.cancel}
        </Button>
      </div>
    </section>
  );
}

// Botón principal del paso 3 (comparar o detener) y el avance que se anuncia mientras corre.
function RunControls(props: {
  t: T;
  progress: RunProgress | null;
  stopping: boolean;
  busy: boolean;
  /** Cantidad de documentos con imagen: los XML no pasan por los motores. */
  images: number;
  hasDocs: boolean;
  onCancel: () => void;
  onRun: () => void;
}) {
  const { t, progress, stopping } = props;
  return (
    <div>
      {progress ? (
        <Button
          size="lg"
          variant="outline"
          className="w-full"
          disabled={stopping}
          onClick={props.onCancel}
        >
          {stopping ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : (
            <Square aria-hidden="true" />
          )}
          {stopping ? t.stopping : t.stop}
        </Button>
      ) : props.images ? (
        <Button size="lg" className="w-full" disabled={props.busy} onClick={props.onRun}>
          <Columns3 aria-hidden="true" />
          {t.compare}
          {props.images > 1 && ` · ${props.images} ${t.docs}`}
        </Button>
      ) : (
        !props.hasDocs && <p className="text-sm text-muted-foreground">{t.compareHint}</p>
      )}
      <p aria-live="polite" className="pt-2 text-sm text-muted-foreground empty:pt-0">
        {progress
          ? `${t.engines[progress.engine].tag}: ${t.processing} ${progress.doc}/${props.images}`
          : null}
      </p>
    </div>
  );
}

// Resumen por documento y motor, cuando hay más de un documento.
function SummaryTable(props: {
  t: T;
  docs: Doc[];
  results: Record<number, DocResults>;
  shown: Row[];
  currentId: number | null;
  onSelect: (id: number) => void;
}) {
  const { t, docs, results, shown, currentId } = props;
  const { locale } = useI18n();
  return (
    <section
      aria-labelledby="summary-title"
      className="rounded-lg border border-border bg-card p-4"
    >
      <h3 id="summary-title" className="font-display text-base font-semibold text-foreground">
        {t.summary}
      </h3>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-muted-foreground">
              <th scope="col" className="py-1.5 pr-3 font-normal">
                {t.cols.doc}
              </th>
              {ENGINES.map(({ id }) => (
                <th key={id} scope="col" className="py-1.5 pr-3 font-normal">
                  {t.engines[id].tag}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {docs.map((doc) => {
              const want = expectedFor(t, doc);
              return (
                <tr key={doc.id} className="border-t border-border">
                  <th scope="row" className="py-1.5 pr-3 text-left font-normal">
                    <button
                      type="button"
                      aria-current={doc.id === currentId || undefined}
                      onClick={() => props.onSelect(doc.id)}
                      className="rounded-sm text-left text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-[current]:font-semibold"
                    >
                      {doc.name}
                    </button>
                  </th>
                  {!doc.url ? (
                    <td colSpan={ENGINES.length} className="py-1.5 pr-3 text-foreground">
                      {(() => {
                        const r = results[doc.id]?.xml;
                        const g = r && want && score(shown, valuesFor(shown, r, t), want);
                        return `${t.xml.tag} (XML)${g && g.total > 0 ? ` · ${g.text} ${t.correct}` : ""}`;
                      })()}
                    </td>
                  ) : (
                    ENGINES.map(({ id }) => {
                      const r = results[doc.id]?.[id];
                      if (r?.status !== "done")
                        return (
                          <td key={id} className="py-1.5 pr-3 text-muted-foreground">
                            {t.status[r?.status ?? "idle"]}
                          </td>
                        );
                      const g = want && score(shown, valuesFor(shown, r, t), want);
                      return (
                        <td key={id} className="py-1.5 pr-3 tabular-nums text-foreground">
                          {g && g.total > 0 && (
                            <span className="font-medium">
                              {g.text} {t.correct} ·{" "}
                            </span>
                          )}
                          {secs(locale, r.ms)} s
                        </td>
                      );
                    })
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

// Tarjeta de un motor (o del XML): qué es, sus acciones, su estado y los valores que leyó.
function EngineCard(props: {
  t: T;
  id: SourceId;
  name: string;
  size: string;
  r: Result;
  shown: Row[];
  expected: Record<string, string> | null;
  webgpu: boolean | null;
  hasImages: boolean;
  busy: boolean;
  /** Si las ubicaciones de este motor están dibujadas sobre la imagen. */
  overlay: boolean;
  onOverlay: (id: EngineId) => void;
  onRun: (id: EngineId) => void;
}) {
  const { t, id, name, size, r, shown, expected } = props;
  const info = id === "xml" ? t.xml : t.engines[id];
  const unsupported = id === "granite" && props.webgpu === false;
  const running = r.status === "loading" || r.status === "running";
  const vals = r.fields && valuesFor(shown, r, t);
  return (
    <section
      aria-labelledby={`engine-${id}`}
      aria-busy={running}
      className={`rounded-lg border bg-card p-5 transition-colors ${running ? "border-primary/60" : "border-border"}`}
    >
      {/* Botones siempre a la derecha, aunque la descripción ocupe varias líneas. */}
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4">
        <div>
          <h3 id={`engine-${id}`} className="font-display text-base font-semibold text-foreground">
            {info.tag}
          </h3>
          <p className="text-xs text-muted-foreground">
            {name}
            {size && ` · ${size}`}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {unsupported ? t.noWebgpu : info.description}
          </p>
        </div>
        {id !== "xml" && props.hasImages && !unsupported && (
          <div className="flex flex-col items-end gap-2 sm:flex-row">
            {/* Solo si el modelo entregó ubicaciones para este documento. */}
            {r.status === "done" && !!r.boxes?.length && (
              <Button
                variant="ghost"
                size="sm"
                aria-pressed={props.overlay}
                onClick={() => props.onOverlay(id)}
                className="aria-pressed:bg-primary/10 aria-pressed:text-primary"
              >
                <ScanSearch aria-hidden="true" />
                {t.showBoxes}
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              disabled={props.busy || props.webgpu === null}
              onClick={() => props.onRun(id)}
            >
              <Play aria-hidden="true" />
              {id === "granite" && !isLoaded("granite") ? t.download : t.run}
            </Button>
          </div>
        )}
      </div>

      <div aria-live="polite" className="mt-4 text-sm empty:mt-0">
        <EngineStatus
          t={t}
          id={id}
          r={r}
          shown={shown}
          vals={vals}
          expected={expected}
          running={running}
        />
      </div>

      {vals && (
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          {shown.map((row) => (
            <FieldValue
              key={row.id}
              t={t}
              label={row.label}
              value={vals[row.id]}
              want={expected?.[row.id]}
            />
          ))}
        </dl>
      )}

      {r.text && (
        <Collapsible className="mt-3" defaultOpen={r.status === "running"}>
          <CollapsibleTrigger className="group flex items-center gap-1 text-sm text-primary hover:underline">
            {t.rawText}
            <ChevronDown
              className="h-4 w-4 transition-transform group-data-[state=open]:rotate-180"
              aria-hidden="true"
            />
          </CollapsibleTrigger>
          <CollapsibleContent>
            <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap rounded-md bg-muted p-3 text-xs text-foreground">
              {r.text}
            </pre>
          </CollapsibleContent>
        </Collapsible>
      )}
    </section>
  );
}

// Estado de un motor: nada si no corrió, el avance mientras corre, o el resumen de lo que encontró.
function EngineStatus(props: {
  t: T;
  id: SourceId;
  r: Result;
  shown: Row[];
  vals?: Record<string, string | undefined>;
  expected: Record<string, string> | null;
  running: boolean;
}) {
  const { t, id, r, shown, vals, expected, running } = props;
  const { locale } = useI18n();
  if (r.status === "idle") return null;
  if (r.status !== "done")
    return (
      <div className="flex flex-col gap-2">
        <p className="flex items-center gap-2 text-muted-foreground">
          {running && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          {t.status[r.status]}
          {r.status === "loading" && r.progress != null && ` ${Math.round(r.progress * 100)} %`}
        </p>
        {r.status === "loading" && r.progress != null && (
          <Progress value={r.progress * 100} className="h-1.5" />
        )}
      </div>
    );
  const found = vals && shown.filter((row) => vals[row.id] !== undefined).length;
  const graded = vals && expected ? score(shown, vals, expected) : null;
  return (
    <p className="text-muted-foreground">
      {id !== "xml" && (
        <>
          <span className="font-medium text-foreground">{secs(locale, r.ms)} s</span> ·{" "}
        </>
      )}
      {found}/{shown.length} {t.found}
      {graded && graded.total > 0 && (
        <>
          {" · "}
          <span className="font-medium text-foreground">
            {graded.text} {t.correct}
          </span>
        </>
      )}
      {r.downloaded ? ` · ${t.firstRun}` : ""}
    </p>
  );
}

// Un valor leído; en las facturas de ejemplo, con ✓/✗ según el valor esperado.
function FieldValue(props: { t: T; label: string; value?: string; want?: string }) {
  const { t, label, value, want } = props;
  const wrong = want !== undefined && !same(value, want);
  return (
    <div className="contents">
      <dt className="text-muted-foreground">{label}</dt>
      <dd
        className={`flex items-start gap-1.5 ${value === undefined ? "text-muted-foreground" : "font-medium text-foreground"}`}
      >
        {/* Verde/rojo propios: --destructive en modo oscuro casi no contrasta con la tarjeta. */}
        {want !== undefined &&
          (wrong ? (
            <X
              role="img"
              className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400"
              aria-label={t.wrong}
            />
          ) : (
            <Check
              role="img"
              className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
              aria-label={t.ok}
            />
          ))}
        <span className="flex flex-col">
          {value ?? (
            <>
              <span aria-hidden="true">—</span>
              <span className="sr-only">{t.notFound}</span>
            </>
          )}
          {wrong && (
            <span className="text-xs font-normal text-muted-foreground">
              {t.expected} {want}
            </span>
          )}
        </span>
      </dd>
    </div>
  );
}

function imageDoc(name: string, blob: Blob, expected?: Expected): Doc {
  return { id: ++seq, name, blob, url: URL.createObjectURL(blob), expected };
}

// XML del SII → datos exactos, uno por documento del envío. null si no trae ninguno.
async function readXml(file: File, t: T, expected?: Expected): Promise<Read | null> {
  const dtes = parseDte(decodeXml(await file.arrayBuffer()));
  if (!dtes.length) return null;
  const read: Read = { docs: [], exact: {} };
  for (const { fields, text } of dtes) {
    const id = ++seq;
    const name = dtes.length > 1 ? `${file.name} · ${t.fields.folio} ${fields.folio}` : file.name;
    read.docs.push({ id, name, expected });
    read.exact[id] = { xml: { status: "done", text, fields, ms: 0 } };
  }
  return read;
}

// Imágenes tal cual, PDF → una imagen por página, XML → sus datos exactos. null si el archivo no sirve.
async function readFile(file: File, t: T, expected?: Expected): Promise<Read | null> {
  if (file.type.startsWith("image/"))
    return { docs: [imageDoc(file.name, file, expected)], exact: {} };
  if (file.type === "application/pdf" || /\.pdf$/i.test(file.name)) {
    const { pdfToImages } = await import("@/lib/extractor/pdf");
    const pages = await pdfToImages(file);
    const name = (p: number) =>
      pages.length > 1 ? `${file.name} · ${t.page} ${p + 1}` : file.name;
    return { docs: pages.map((page, p) => imageDoc(name(p), page)), exact: {} };
  }
  if (/xml/.test(file.type) || /\.xml$/i.test(file.name)) return readXml(file, t, expected);
  return null;
}

// Fila de exportación de un documento y motor (ninguna si no terminó); montos como número para poder sumar en Excel.
function exportRow(
  doc: Doc,
  { id, name }: { id: SourceId; name: string },
  r: Result | undefined,
  shown: Row[],
  t: T,
  graded: boolean
): Cell[][] {
  if (r?.status !== "done" || !r.fields) return [];
  const f = r.fields;
  const vals = valuesFor(shown, r, t);
  const money: Partial<Record<string, number>> = { neto: f.neto, iva: f.iva, total: f.total };
  const tag = id === "xml" ? t.xml.tag : t.engines[id].tag;
  const row: Cell[] = [doc.name, tag, name, Math.round(r.ms ?? 0) / 1000];
  row.push(...shown.map((s) => (s.id in money ? money[s.id] : vals[s.id])));
  const want = expectedFor(t, doc);
  if (graded) row.push(want ? score(shown, vals, want).text : null);
  return [row];
}

// Ubicaciones sobre la imagen: la caja más chica donde el propio modelo leyó cada valor.
function marksFor(shown: Row[], r: Result | undefined, t: T): Mark[] | null {
  if (!r?.boxes) return null;
  const vals = valuesFor(shown, r, t);
  // Si varios valores caen en la misma caja (Granite suele entregar la tabla completa), una sola marca.
  const byBox = new Map<Box, string[]>();
  for (const row of shown) {
    const box = vals[row.id] && locate(r.boxes, vals[row.id] as string);
    if (box) byBox.set(box, [...(byBox.get(box) ?? []), row.label]);
  }
  return [...byBox].map(([box, labels]) => ({ ...box, label: labels.join(" · ") }));
}

function valuesFor(rows: Row[], r: Result, t: T) {
  const base = r.fields ? values(r.fields, t) : undefined;
  return Object.fromEntries(
    rows.map((row) => [
      row.id,
      row.custom ? extractByLabel(r.text ?? "", row.label) : base?.[row.id as FieldKey],
    ])
  ) as Record<string, string | undefined>;
}

const SOURCES: { id: SourceId; name: string }[] = [...ENGINES, { id: "xml", name: XML_NAME }];

/** Igual, o mismo número: el XML trae el folio sin ceros a la izquierda ("4512" = "004512"). */
const same = (a: string | undefined, b: string) =>
  a === b || (a !== undefined && /^\d+$/.test(a) && /^\d+$/.test(b) && Number(a) === Number(b));

const key = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");

function locate(boxes: Box[], value: string): Box | undefined {
  const k = key(value);
  if (k.length < 3) return undefined;
  return boxes.filter((b) => key(b.text).includes(k)).sort((a, b) => a.w * a.h - b.w * b.h)[0];
}

// Solo cuentan los campos con valor esperado (los propios del usuario no tienen).
function score(
  rows: Row[],
  vals: Record<string, string | undefined>,
  want: Record<string, string>
) {
  const graded = rows.filter((row) => row.id in want);
  const ok = graded.filter((row) => same(vals[row.id], want[row.id])).length;
  return { total: graded.length, text: `${ok}/${graded.length}` };
}

function values(f: Fields, t: T): Record<FieldKey, string | undefined> {
  return {
    tipo: f.tipo,
    folio: f.folio,
    emisor: f.ruts[0],
    receptor: f.ruts[1],
    fecha: f.fecha,
    neto: clp(f.neto),
    iva: clp(f.iva),
    total: clp(f.total),
    cuadra: f.cuadra === undefined ? undefined : f.cuadra ? t.yes : t.no,
  };
}

function StepTitle({ n, id, children }: { n: number; id: string; children: ReactNode }) {
  return (
    <h2
      id={id}
      className="flex items-center gap-2 font-display text-lg font-semibold text-foreground"
    >
      <span
        aria-hidden="true"
        className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-semibold text-primary"
      >
        {n}
      </span>
      {children}
    </h2>
  );
}
