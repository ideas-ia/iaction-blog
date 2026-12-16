// Ofuscación de datos sensibles: el CRM solo guarda la versión oculta y el modelo solo la ve así.
import { formatRut, rutDv } from "../extractor/fields.ts";

export type Sensitive = {
  kind: "rut" | "phone" | "email" | "number";
  masked: string;
  valid?: boolean;
};

const EMAIL =
  /\b([A-Za-z0-9])[A-Za-z0-9._%+-]*@([A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,})\b/g;
const RUT = /(?<![\d.•])(\d{1,2}(?:\.\d{3}){2}|\d{7,8})-([\dkK])\b/g;
const PHONE = /(?<![\d•])(?:\+?56[\s-]?)?9[\s-]?\d{4}[\s-]?(\d{4})(?!\d)/g;
// Los puntos de miles cortan la secuencia: "$1.250.000" no es un número largo.
const LONG = /(?<![\d.,•])\d{8,}(?![\d.,])/g;

/** Reemplaza RUT, teléfonos, correos y secuencias de 8 o más dígitos por su versión ofuscada. */
export function maskText(text: string): { text: string; found: Sensitive[] } {
  const found: Sensitive[] = [];
  const keep = (s: Sensitive) => {
    found.push(s);
    return s.masked;
  };
  const out = text
    .replace(EMAIL, (_, first: string, domain: string) =>
      keep({ kind: "email", masked: `${first}•••@${domain}` })
    )
    .replace(RUT, (_, rawBody: string, rawDv: string) => {
      const body = rawBody.replaceAll(".", "");
      const dv = rawDv.toUpperCase();
      let hidden = body.length - 3;
      const masked = formatRut(body, dv).replace(/\d/g, (d) => (hidden-- > 0 ? "•" : d));
      return keep({ kind: "rut", masked, valid: rutDv(body) === dv });
    })
    .replace(PHONE, (_, last: string) => keep({ kind: "phone", masked: `+56 9 •••• ${last}` }))
    .replace(LONG, (digits) => keep({ kind: "number", masked: `•••• ${digits.slice(-4)}` }));
  return { text: out, found };
}
