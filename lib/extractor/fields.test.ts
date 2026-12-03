// Ejecutar: node --test lib/extractor/fields.test.ts
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { decodeXml, parseDte } from "./dte.ts";
import { docTagsBoxes } from "./engines.ts";
import { extractFields, rutDv } from "./fields.ts";

test("dígito verificador del RUT", () => {
  assert.equal(rutDv("76354771"), "K");
  assert.equal(rutDv("12345678"), "5");
  assert.equal(rutDv("11111111"), "1");
});

test("factura electrónica típica (texto línea a línea)", () => {
  const text = `COMERCIAL ANDES SPA
R.U.T.: 76.354.771-K
FACTURA ELECTRÓNICA
Nº 004512
Fono: 22 345 6789
Fecha Emisión: 14 de noviembre de 2026
Señor(es): Distribuidora Sur Ltda.  RUT: 12.345.678-5
Cant  Descripción        P. Unitario   Total
10    Resma papel carta  $ 4.500       $ 45.000
MONTO NETO   $ 45.000
I.V.A. 19%   $ 8.550
TOTAL        $ 53.550`;
  const f = extractFields(text);
  assert.equal(f.tipo, "FACTURA ELECTRONICA");
  assert.equal(f.folio, "004512");
  assert.deepEqual(f.ruts, ["76.354.771-K", "12.345.678-5"]);
  assert.equal(f.fecha, "14-11-2026");
  assert.equal(f.neto, 45000);
  assert.equal(f.iva, 8550);
  assert.equal(f.total, 53550);
  assert.equal(f.cuadra, true);
});

test("etiqueta y monto en líneas separadas, RUT inválido descartado, fecha numérica", () => {
  const f = extractFields(
    "RUT 76.354.771-1\nRUT 12345678-5\nFecha: 3/2/2026\nNETO\n100.000\nIVA\n19.000\nTOTAL\n119.001"
  );
  assert.deepEqual(f.ruts, ["12.345.678-5"]);
  assert.equal(f.fecha, "03-02-2026");
  assert.equal(f.total, 119001);
  assert.equal(f.cuadra, false);
});

test("ruido típico de OCR en la etiqueta del IVA", () => {
  assert.equal(extractFields("IL.V.A. 19% $ 92.146").iva, 92146);
  assert.equal(extractFields("1.V.A. 19% $ 92.146").iva, 92146);
  assert.equal(extractFields("FACTURA ELECTRONICA N' 004512").folio, "004512");
});

test("PaddleOCR: cajas sueltas se agrupan en renglones ordenados por x", async () => {
  const { toLines } = await import("./engines.ts");
  const box = (text: string, x: number, y: number) => ({
    text,
    poly: [
      [x, y],
      [x + 50, y],
      [x + 50, y + 20],
      [x, y + 20],
    ] as [number, number][],
  });
  assert.equal(
    toLines([box("$ 45.000", 300, 102), box("TOTAL", 10, 140), box("MONTO NETO", 10, 100)]),
    "MONTO NETO  $ 45.000\nTOTAL"
  );
});

test("Granite: DocTags a texto plano", async () => {
  const { docTagsToText } = await import("./engines.ts");
  assert.equal(
    docTagsToText(
      "<doctag><text><loc_1><loc_2>RUT 1-9</text><otsl><fcel>Neto<fcel>100<nl></otsl></doctag>"
    ),
    "RUT 1-9\n| Neto | 100"
  );
});

test("campo libre por etiqueta: corta en la columna siguiente y respeta tildes", async () => {
  const { extractByLabel } = await import("./fields.ts");
  const text = `Señor(es): Distribuidora Sur Ltda. R.U.T.: 77.123.456-9
Dirección: Los Carrera 455, Concepción Fecha Emisión: 14 de noviembre de 2026
Giro: Distribución mayorista  Condición de pago: 30 días
Razón social
Comercial Los Andes SpA`;
  assert.equal(extractByLabel(text, "señor(es)"), "Distribuidora Sur Ltda.");
  assert.equal(extractByLabel(text, "Direccion"), "Los Carrera 455, Concepción");
  assert.equal(extractByLabel(text, "condición de pago:"), "30 días");
  assert.equal(extractByLabel(text, "Giro"), "Distribución mayorista");
  assert.equal(extractByLabel(text, "Razón social"), "Comercial Los Andes SpA");
  assert.equal(extractByLabel(text, "Patente"), undefined);
  assert.equal(
    extractByLabel("| Giro: | Venta de artículos | Fono: 22", "giro"),
    "Venta de artículos"
  );
});

test("CSV: comillas, comas, saltos, números y fórmulas neutralizadas", async () => {
  const { toCsv } = await import("./export.ts");
  assert.equal(
    toCsv([
      ["Documento", "Total"],
      ['factura "A", 1.png', 577126],
      ["=HYPERLINK(1)", null],
      ["línea\nnueva", -5],
    ]),
    'Documento,Total\r\n"factura ""A"", 1.png",577126\r\n\'=HYPERLINK(1),\r\n"línea\nnueva",-5'
  );
});

test("detección de campos libres: conocidos + 'Etiqueta:' por columna, sin repetir predefinidos", async () => {
  const { detectLabels } = await import("./fields.ts");
  const text = `R.U.T.: 76.354.771-K
Señor(es): Distribuidora Sur Ltda.  R.U.T.: 77.123.456-9
Dirección: Los Carrera 455  Fecha Emisión: 14 de noviembre de 2026
Condición de pago: 30 días
| Vendedor: | Juan Pérez | Bodega: Central
MONTO NETO $ 484.980
Patente`;
  assert.deepEqual(detectLabels(text), [
    "Señor(es)",
    "Dirección",
    "Condición de pago",
    "Vendedor",
    "Bodega",
  ]);
});

test("XML del SII: campos exactos y texto con etiquetas", () => {
  const xml = decodeXml(
    new Uint8Array(readFileSync("public/ejemplos/factura-ejemplo-1.xml")).buffer
  );
  const [dte, ...rest] = parseDte(xml);
  assert.equal(rest.length, 0);
  assert.deepEqual(dte.fields, {
    tipo: "FACTURA ELECTRONICA",
    folio: "4512",
    ruts: ["76.354.771-K", "77.123.456-9"],
    fecha: "14-11-2026",
    neto: 484980,
    iva: 92146,
    exento: undefined,
    total: 577126,
    cuadra: true,
  });
  assert.match(dte.text, /^Giro: Venta de artículos de oficina$/m);
  assert.match(dte.text, /^Detalle: 2 × Silla ergonómica gerencial \$ 379\.980$/m);
});

test("EnvioDTE con varios documentos, prefijos y entidades; el TED no se cuenta", () => {
  const doc = (folio: string) =>
    `<sii:Documento><sii:Encabezado><sii:IdDoc><sii:TipoDTE>39</sii:TipoDTE><sii:Folio>${folio}</sii:Folio></sii:IdDoc><sii:Emisor><sii:RznSocEmisor>A &amp; B</sii:RznSocEmisor></sii:Emisor></sii:Encabezado><sii:TED><sii:DD><sii:F>999</sii:F></sii:DD></sii:TED></sii:Documento>`;
  const dtes = parseDte(`<sii:EnvioBOLETA>${doc("1")}${doc("2")}</sii:EnvioBOLETA>`);
  assert.deepEqual(
    dtes.map((d) => [d.fields.tipo, d.fields.folio]),
    [
      ["BOLETA ELECTRONICA", "1"],
      ["BOLETA ELECTRONICA", "2"],
    ]
  );
  assert.match(dtes[0].text, /^Razón social: A & B$/m);
  assert.equal(parseDte("<html>no es un DTE</html>").length, 0);
});

test("ubicaciones de DocTags (grilla 0–500)", () => {
  const boxes = docTagsBoxes(
    "<doctag><text><loc_50><loc_100><loc_150><loc_125>N° 004512</text><otsl><loc_0><loc_250><loc_500><loc_300><fcel>NETO<fcel>$ 484.980<nl></otsl></doctag>"
  );
  assert.deepEqual(boxes[0], { text: "N° 004512", x: 0.1, y: 0.2, w: 0.2, h: 0.05 });
  assert.equal(boxes[1].text, "| NETO | $ 484.980");
  assert.equal(boxes.length, 2);
});
