// XML de documentos tributarios electrónicos del SII (factura, boleta, notas…): los datos vienen exactos, sin OCR.
// Regex y no DOMParser: el formato es plano y así también corre en los tests de Node.

import { cuadra, type Fields, formatRut } from "./fields.ts";

const TIPO_DTE: Record<string, string> = {
  "33": "FACTURA ELECTRONICA",
  "34": "FACTURA NO AFECTA O EXENTA ELECTRONICA",
  "39": "BOLETA ELECTRONICA",
  "41": "BOLETA EXENTA ELECTRONICA",
  "46": "FACTURA DE COMPRA ELECTRONICA",
  "52": "GUIA DE DESPACHO ELECTRONICA",
  "56": "NOTA DE DEBITO ELECTRONICA",
  "61": "NOTA DE CREDITO ELECTRONICA",
  "110": "FACTURA DE EXPORTACION ELECTRONICA",
};

// Etiquetas como las impresas en el documento, para que los campos propios ("Giro", "Dirección"…) se encuentren igual que en el OCR.
const LABELS: Record<string, string> = {
  TipoDTE: "Tipo",
  Folio: "Folio",
  FchEmis: "Fecha emisión",
  FchVenc: "Fecha de vencimiento",
  FmaPago: "Forma de pago",
  TermPagoGlosa: "Condición de pago",
  RUTEmisor: "RUT emisor",
  RznSoc: "Razón social",
  RznSocEmisor: "Razón social",
  GiroEmis: "Giro",
  GiroEmisor: "Giro",
  Telefono: "Teléfono",
  CorreoEmisor: "Email",
  DirOrigen: "Dirección",
  CmnaOrigen: "Comuna",
  CiudadOrigen: "Ciudad",
  RUTRecep: "RUT receptor",
  RznSocRecep: "Señor(es)",
  GiroRecep: "Giro receptor",
  Contacto: "Contacto",
  CorreoRecep: "Email receptor",
  DirRecep: "Dirección receptor",
  CmnaRecep: "Comuna receptor",
  CiudadRecep: "Ciudad receptor",
  MntNeto: "Neto",
  MntExe: "Exento",
  TasaIVA: "Tasa IVA",
  IVA: "IVA",
  MntTotal: "Total",
};

const FORMA_PAGO: Record<string, string> = { "1": "Contado", "2": "Crédito", "3": "Sin costo" };
const MONEY = new Set(["MntNeto", "MntExe", "IVA", "MntTotal", "MontoItem"]);

const block = (tag: string) =>
  new RegExp(`<(?:[\\w-]+:)?${tag}\\b[\\s\\S]*?<\\/(?:[\\w-]+:)?${tag}>`, "g");

const decode = (s: string) =>
  s
    .replace(/&#x([\da-f]+);/gi, (_, h) => String.fromCodePoint(Number.parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .trim();

/** Elementos hoja (<Tag>valor</Tag>) en orden de aparición. */
const leaves = (xml: string): [string, string][] =>
  [...xml.matchAll(/<(?:[\w-]+:)?([\w-]+)(?:\s[^>]*)?>([^<]*)<\/(?:[\w-]+:)?\1>/g)].map((m) => [
    m[1],
    decode(m[2]),
  ]);

const rut = (s: string) => {
  const [body, dv] = s.replace(/\./g, "").toUpperCase().split("-");
  return dv ? formatRut(body, dv) : s;
};
const fecha = (iso: string) => iso.split("-").reverse().join("-"); // 2026-11-14 → 14-11-2026
const money = (n: string) => `$ ${Number(n).toLocaleString("es-CL")}`;

function show(tag: string, value: string) {
  if (tag === "TipoDTE") return TIPO_DTE[value] ?? value;
  if (tag.startsWith("Fch")) return fecha(value);
  if (tag.startsWith("RUT")) return rut(value);
  if (tag === "FmaPago") return FORMA_PAGO[value] ?? value;
  return MONEY.has(tag) ? money(value) : value;
}

export type Dte = { fields: Fields; text: string };

/** Un DTE suelto o un EnvioDTE/EnvioBOLETA con varios documentos. */
export function parseDte(xml: string): Dte[] {
  return (xml.match(block("Documento")) ?? []).map((raw) => {
    // El TED (timbre) repite RUT, folio y montos: se descarta para no duplicar.
    const doc = raw.replace(block("TED"), "");
    const items = doc.match(block("Detalle")) ?? [];
    const head = items.reduce((d, item) => d.replace(item, ""), doc);

    const v: Record<string, string> = {};
    const lines: string[] = [];
    for (const [tag, value] of leaves(head)) {
      if (!value) continue;
      v[tag] ??= value;
      if (LABELS[tag]) lines.push(`${LABELS[tag]}: ${show(tag, value)}`);
    }
    for (const item of items) {
      const d = Object.fromEntries(leaves(item));
      const parts = [d.QtyItem && `${d.QtyItem} ×`, d.NmbItem, d.MontoItem && money(d.MontoItem)];
      lines.push(`Detalle: ${parts.filter(Boolean).join(" ")}`);
    }

    const n = (tag: string) => (v[tag] === undefined ? undefined : Number(v[tag]));
    const [neto, iva, exento, total] = ["MntNeto", "IVA", "MntExe", "MntTotal"].map(n);
    const fields: Fields = {
      tipo: TIPO_DTE[v.TipoDTE],
      folio: v.Folio,
      ruts: [v.RUTEmisor, v.RUTRecep].filter(Boolean).map(rut),
      fecha: v.FchEmis && fecha(v.FchEmis),
      neto,
      iva,
      exento,
      total,
      cuadra: cuadra(neto, iva, exento, total),
    };
    return { fields, text: lines.join("\n") };
  });
}

/** Los XML del SII suelen venir en ISO-8859-1: se decodifican según la codificación que declaran. */
export function decodeXml(bytes: ArrayBuffer): string {
  const head = new TextDecoder("latin1").decode(bytes.slice(0, 200));
  const encoding = head.match(/encoding=["']([\w-]+)["']/i)?.[1] ?? "utf-8";
  try {
    return new TextDecoder(encoding).decode(bytes);
  } catch {
    return new TextDecoder().decode(bytes); // codificación desconocida
  }
}
