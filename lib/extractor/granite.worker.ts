// Granite-Docling en un Worker: la generación (WebGPU, decenas de segundos) no traba la página y se puede interrumpir.
// Mensajes: {type:"load"} → progress… → ready · {type:"run", image} → partial… → done · {type:"interrupt"}.

import {
  AutoModelForVision2Seq,
  AutoProcessor,
  InterruptableStoppingCriteria,
  RawImage,
  TextStreamer,
} from "@huggingface/transformers";

const ID = "onnx-community/granite-docling-258M-ONNX";
const stop = new InterruptableStoppingCriteria();
const post = (msg: object) => self.postMessage(msg);

async function loadModel() {
  const processor = await AutoProcessor.from_pretrained(ID);
  if (!processor.tokenizer) throw new Error("granite-docling: el processor no trae tokenizer");
  // ~550 MB. Probado con las facturas de ejemplo: visión en fp16/int8/q4 o decoder en fp16 generan basura
  // ("!!!!", "s s s"); decoder q8 es limpio pero ~6× más lento en WebGPU. q4 a veces repite filas.
  const model = await AutoModelForVision2Seq.from_pretrained(ID, {
    dtype: { embed_tokens: "q8", vision_encoder: "fp32", decoder_model_merged: "q4" },
    device: "webgpu",
    progress_callback: (p) => {
      if (p.status === "progress_total") post({ type: "progress", p: p.progress / 100 });
    },
  });
  return { processor, tokenizer: processor.tokenizer, model };
}

let loading: ReturnType<typeof loadModel> | undefined;

self.onmessage = async ({ data }: MessageEvent) => {
  if (data.type === "interrupt") return stop.interrupt();
  try {
    loading ??= loadModel().catch((e) => {
      loading = undefined;
      throw e;
    });
    const { processor, tokenizer, model } = await loading;
    if (data.type === "load") return post({ type: "ready" });

    stop.reset();
    const messages = [
      {
        role: "user",
        content: [{ type: "image" }, { type: "text", text: "Convert this page to docling." }],
      },
    ];
    const prompt = processor.apply_chat_template(messages as never, {
      add_generation_prompt: true,
    });
    const inputs = await processor(prompt, [await RawImage.fromBlob(data.image)], {
      do_image_splitting: true,
    });
    let raw = "";
    await model.generate({
      ...inputs,
      // Una factura ocupa ~1.000 tokens; el tope corta antes los bucles de repetición de q4.
      max_new_tokens: 2048,
      stopping_criteria: stop,
      streamer: new TextStreamer(tokenizer, {
        skip_prompt: true,
        skip_special_tokens: false,
        callback_function: (t: string) => {
          raw += t;
          post({ type: "partial", raw });
        },
      }),
    });
    post({ type: "done", raw });
  } catch (e) {
    post({ type: "error", message: e instanceof Error ? e.message : String(e) });
  }
};
