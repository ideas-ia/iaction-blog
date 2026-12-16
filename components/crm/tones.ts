// Tonos de notificación sintetizados con Web Audio: sin archivos que descargar. Breves (< 0,5 s) y a
// bajo volumen; el visitante ya interactuó (eligió un modo), así que el navegador permite el audio.
let ctx: AudioContext | undefined;

function note(
  c: AudioContext,
  freq: number,
  at: number,
  length: number,
  peak: number,
  type: OscillatorType
) {
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  // Ataque corto y caída exponencial: suena a campanita, no a pitido.
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(peak, at + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  osc.connect(gain).connect(c.destination);
  osc.start(at);
  osc.stop(at + length + 0.02);
}

/** Celular: dos notas agudas ascendentes (mi6 → la6). CRM: dos notas graves y cálidas (re5 → la5). */
export function playTone(kind: "phone" | "crm") {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
    const t = ctx.currentTime + 0.01;
    if (kind === "phone") {
      note(ctx, 1318.5, t, 0.16, 0.05, "sine");
      note(ctx, 1760, t + 0.08, 0.22, 0.04, "sine");
    } else {
      note(ctx, 587.3, t, 0.32, 0.06, "triangle");
      note(ctx, 880, t + 0.07, 0.38, 0.035, "sine");
    }
  } catch {
    // Sin Web Audio (o bloqueado): la demo sigue sin sonido.
  }
}
