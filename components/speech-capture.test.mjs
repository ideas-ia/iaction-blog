// Comprobación de la segmentación: `pnpm test` (node --test, sin dependencias).
import assert from "node:assert/strict";
import { test } from "node:test";
import { feed, newTrack, nextJob, settle } from "./speech-capture.ts";

const BLOCK = 1600; // 0,1 s a 16 kHz
const feedBlocks = (t, n, level) => {
  for (let i = 0; i < n; i++) feed(t, new Float32Array(BLOCK).fill(level));
};
const voice = (t, n) => feedBlocks(t, n, 0.1);
const silence = (t, n) => feedBlocks(t, n, 0);

test("una pausa cierra la frase, con su inicio y el instante en que empezó la voz", () => {
  const t = newTrack();
  silence(t, 5);
  assert.equal(t.len, 4800, "del silencio previo solo se guardan 0,3 s");
  voice(t, 10);
  silence(t, 7);
  assert.equal(t.len, 0, "la pista queda lista para la frase siguiente");
  const next = nextJob([t]);
  assert.deepEqual(
    { ...next.job, chunks: undefined },
    { index: 0, kind: "all", len: 32000, start: 3200, onset: 8000, chunks: undefined }
  );
  assert.equal(next.pcm.length, 32000);
  assert.equal(nextJob([t]), null);
});

test("una frase en curso se retranscribe cada medio segundo de audio nuevo", () => {
  const t = newTrack();
  voice(t, 4);
  assert.equal(nextJob([t]), null);
  voice(t, 1);
  assert.equal(nextJob([t])?.job.kind, "partial");
  assert.equal(nextJob([t]), null);
});

test("una frase de más de 12 s se corta: lo final sale de la pista y la cola sigue en curso", () => {
  const t = newTrack();
  voice(t, 121);
  const { job } = nextJob([t]);
  assert.equal(job.kind, "cut");
  const words = [
    { text: "hola", start: 0, end: 5 },
    { text: "mundo", start: 11, end: 12 },
  ];
  assert.deepEqual(settle(job, t, "hola mundo", words), { final: [words[0]], partial: "mundo" });
  assert.equal(t.len, 121 * BLOCK - 5 * 16000, "se descartan los 5 s ya finales");
  assert.equal(t.sentLen, 0);
});

test("un corte cuya frase se cerró mientras tanto no da nada por final", () => {
  const t = newTrack();
  voice(t, 121);
  const { job } = nextJob([t]);
  silence(t, 7);
  assert.deepEqual(settle(job, t, "hola", [{ text: "hola", start: 0, end: 5 }]), {
    final: [],
    partial: "hola",
  });
  assert.equal(nextJob([t])?.job.kind, "all");
});
