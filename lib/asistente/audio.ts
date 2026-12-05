/** Frecuencia que esperan el detector de voz y el transcriptor. */
export const SAMPLE_RATE = 16000;

/** Decodifica cualquier audio que el navegador entienda y lo deja en mono a 16 kHz. */
export async function toPcm(audio: Blob): Promise<Float32Array<ArrayBuffer>> {
  // Un contexto a 16 kHz hace que `decodeAudioData` remuestree por nosotros.
  const ctx = new AudioContext({ sampleRate: SAMPLE_RATE });
  try {
    const decoded = await ctx.decodeAudioData(await audio.arrayBuffer());
    const mono = new Float32Array(decoded.length);
    for (let c = 0; c < decoded.numberOfChannels; c++) {
      const channel = decoded.getChannelData(c);
      for (let i = 0; i < mono.length; i++) mono[i] += channel[i] / decoded.numberOfChannels;
    }
    return mono;
  } finally {
    await ctx.close();
  }
}

/**
 * Graba el micrófono hasta que se llame a `stop`, que entrega la grabación.
 * Con `onPartial`, además avisa cada segundo con todo lo grabado hasta ese momento.
 */
export async function record(
  onPartial?: (soFar: Blob) => void
): Promise<{ stop: () => Promise<Blob> }> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const recorder = new MediaRecorder(stream);
  const parts: Blob[] = [];
  recorder.ondataavailable = (e) => {
    parts.push(e.data);
    onPartial?.(new Blob(parts, { type: recorder.mimeType }));
  };
  recorder.start(onPartial && 1000);
  return {
    stop: () =>
      new Promise((resolve) => {
        recorder.onstop = () => {
          for (const track of stream.getTracks()) track.stop();
          resolve(new Blob(parts, { type: recorder.mimeType }));
        };
        recorder.stop();
      }),
  };
}
