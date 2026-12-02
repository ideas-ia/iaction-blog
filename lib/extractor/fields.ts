// Reglas para documentos tributarios chilenos: mismas para los tres motores de OCR.

export type Fields = {
  tipo?: string;
  folio?: string;
  ruts: string[];
  fecha?: string;
  neto?: number;
  iva?: number;
  exento?: number;
  total?: number;
  /** neto × 19 % = IVA y neto + IVA + exento = total. undefined si faltan montos para verificar. */
  cuadra?: boolean;
};

const TIPOS = [
  "FACTURA NO AFECTA O EXENTA ELECTRONICA",
  "FACTURA ELECTRONICA",
  "BOLETA ELECTRONICA",
  "NOTA DE CREDITO ELECTRONICA",
  "NOTA DE DEBITO ELECTRONICA",
  "GUIA DE DESPACHO ELECTRONICA",
  "ORDEN DE COMPRA",
  "COTIZACION",
  "FACTURA",
  "BOLETA",
];

const MESES = [
  "ENERO",
  "FEBRERO",
  "MARZO",
  "ABRIL",
  "MAYO",
  "JUNIO",
  "JULIO",
  "AGOSTO",
  "SEPTIEMBRE",
  "OCTUBRE",
  "NOVIEMBRE",
  "DICIEMBRE",
];

const normalize = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase();

export function rutDv(body: string): string {
  let sum = 0;
  let factor = 2;
  for (let i = body.length - 1; i >= 0; i--) {
    sum += Number(body[i]) * factor;
    factor = factor === 7 ? 2 : factor + 1;
  }
  const dv = 11 - (sum % 11);
  return dv === 11 ? "0" : dv === 10 ? "K" : String(dv);
}

export const formatRut = (body: string, dv: string) =>
  `${body.replace(/\B(?=(\d{3})+(?!\d))/g, ".")}-${dv}`;

// Montos en formato chileno: "$ 1.190.000" → 1190000. Ignora porcentajes ("IVA 19%").
function lastAmount(line: string): number | undefined {
  const clean = line.replace(/\d+(?:[.,]\d+)?\s*%/g, "");
  const nums = clean.match(/\d{1,3}(?:[.,]\d{3})+|\d+/g);
  if (!nums) return undefined;
  return Number(nums[nums.length - 1].replace(/[.,]/g, ""));
}

function amountFor(lines: string[], label: RegExp): number | undefined {
  // El último match gana: el "MONTO TOTAL" suele ir al final, después de totales parciales.
  let found: number | undefined;
  lines.forEach((line, i) => {
    if (!label.test(line)) return;
    // Algunos OCR separan la etiqueta y el monto en líneas distintas.
    const value = lastAmount(line.replace(label, "")) ?? lastAmount(lines[i + 1] ?? "");
    if (value !== undefined) found = value;
  });
  return found;
}

export function extractFields(text: string): Fields {
  const upper = normalize(text);
  const lines = upper.split("\n");

  const ruts: string[] = [];
  for (const m of upper.matchAll(/\b(\d{1,2}[.,\s]?\d{3}[.,\s]?\d{3})\s*-\s*([\dK])\b/g)) {
    const body = m[1].replace(/\D/g, "");
    if (rutDv(body) !== m[2]) continue;
    const rut = formatRut(body, m[2]);
    if (!ruts.includes(rut)) ruts.push(rut);
  }

  let fecha: string | undefined;
  const numeric = upper.match(/\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})\b/);
  const written = upper.match(/\b(\d{1,2})\s+DE\s+([A-Z]+)\s+(?:DE(?:L)?\s+)?(\d{4})\b/);
  const pick =
    numeric && (!written || (numeric.index ?? 0) < (written.index ?? 0))
      ? { d: +numeric[1], m: +numeric[2], y: numeric[3] }
      : written && MESES.includes(written[2])
        ? { d: +written[1], m: MESES.indexOf(written[2]) + 1, y: written[3] }
        : undefined;
  if (pick && pick.m >= 1 && pick.m <= 12 && pick.d >= 1 && pick.d <= 31) {
    fecha = `${String(pick.d).padStart(2, "0")}-${String(pick.m).padStart(2, "0")}-${pick.y}`;
  }

  const folio = upper.match(/\b(?:FOLIO|N[°º'O]|NRO|NUMERO)\.?\s*:?\s*(\d{1,10})\b/)?.[1];
  const tipo = TIPOS.find((t) => upper.replace(/\s+/g, " ").includes(t));

  const neto = amountFor(lines, /\bNETO\b/);
  // [IL1]{1,2}: el OCR suele leer "I.V.A." como "IL.V.A." o "1.V.A.".
  const iva = amountFor(lines, /\b[IL1]{1,2}\.?\s?V\.?\s?A\.?(?=\W|$)/);
  const exento = amountFor(lines, /\bEXENTO\b/);
  const total = amountFor(lines, /(?<!SUB\s?)\bTOTAL\b/);

  return {
    tipo,
    folio,
    ruts,
    fecha,
    neto,
    iva,
    exento,
    total,
    cuadra: cuadra(neto, iva, exento, total),
  };
}

/** neto × 19 % = IVA (±1 por redondeo) y neto + IVA + exento = total; undefined si faltan montos. */
export function cuadra(neto?: number, iva?: number, exento?: number, total?: number) {
  if (neto === undefined || iva === undefined) return undefined;
  const ok = Math.abs(Math.round(neto * 0.19) - iva) <= 1;
  return total === undefined ? ok : ok && neto + iva + (exento ?? 0) === total;
}

// Dónde termina un valor si la línea sigue: celda de tabla ("|", Granite), columna (doble espacio) o etiqueta habitual.
const NEXT_LABEL =
  /\s*\||\s{2,}|\s(?=(?:R\.?\s?U\.?\s?T|FECHA|GIRO|DIRECCION|COMUNA|CIUDAD|CONDICION|FONO|TELEFONO|E-?MAIL|CORREO|SENOR)\b)/;

// Campo libre: busca la etiqueta (sin distinguir mayúsculas ni tildes) y toma lo que sigue, o la línea siguiente.
// shortcut: heurística "etiqueta: valor"; para campos sin etiqueta visible haría falta un LLM.
export function extractByLabel(text: string, label: string): string | undefined {
  const target = normalize(label.trim()).replace(/[:\s]+$/, "");
  if (!target) return undefined;
  const lines = text.normalize("NFC").split("\n");
  for (let i = 0; i < lines.length; i++) {
    const upper = normalize(lines[i]); // mismo largo que la línea en NFC: los índices coinciden
    const at = upper.indexOf(target);
    if (at === -1) continue;
    const start = at + target.length;
    const rest = upper.slice(start).replace(/^[\s:.\-–|]+/, "");
    const from = start + (upper.length - start - rest.length);
    const cut = rest.search(NEXT_LABEL);
    const value = lines[i].slice(from, cut === -1 ? undefined : from + cut).trim();
    if (value) return value;
    const next = lines[i + 1]?.trim();
    if (next) return next;
  }
  return undefined;
}

// Etiquetas frecuentes en facturas, OC y cotizaciones chilenas (fuera de los campos predefinidos).
const KNOWN_LABELS = [
  "Señor(es)",
  "Razón social",
  "Giro",
  "Dirección",
  "Comuna",
  "Ciudad",
  "Condición de pago",
  "Forma de pago",
  "Fecha de vencimiento",
  "Vencimiento",
  "Teléfono",
  "Fono",
  "Email",
  "Correo",
  "Contacto",
  "Vendedor",
  "Orden de compra",
  "Guía de despacho",
  "Patente",
  "Referencia",
  "Observaciones",
];
// Ya cubiertas por los campos predefinidos.
const PREDEFINED =
  /^(R\.?\s?U\.?\s?T\.?|FECHA( DE)?( EMISION)?|(MONTO )?NETO|I\.?V\.?A\.?|(MONTO )?TOTAL|FOLIO|N[°º]|NRO)$/;

// Propone campos libres para aprobar: etiquetas conocidas presentes y cualquier "Etiqueta:" al inicio de una columna.
export function detectLabels(text: string): string[] {
  const found = new Map<string, string>();
  const add = (label: string) => {
    const key = normalize(label).replace(/\s+/g, " ").trim();
    if (key && !PREDEFINED.test(key) && !found.has(key) && extractByLabel(text, label)) {
      found.set(key, label.trim());
    }
  };
  for (const label of KNOWN_LABELS) add(label);
  for (const line of text.normalize("NFC").split("\n")) {
    for (const segment of line.split(/\s{2,}|\s*\|\s*/)) {
      const m = segment.match(/^\s*(\p{L}[\p{L}()º.\s]{1,28}?)\s*:/u);
      if (m) add(m[1]);
    }
  }
  return [...found.values()];
}
