/* tslint:disable */
/* eslint-disable */

/**
 * Segmentos con tiempo (JSON de `Segment[]`) → fragmentos.
 */
export function chunk_segments(segments: string): string;

/**
 * Texto → fragmentos, como JSON de `Segment[]`.
 */
export function chunk_text(text: string): string;

/**
 * Respuesta del modelo + fragmentos → mensajes A2UI, como JSON.
 */
export function compile_answer(answer: string, question: string, hits: string, lang: string, surface: string): string;

/**
 * Devuelve `{ messages, schema }` para pedirle la respuesta al modelo.
 */
export function prompt(question: string, hits: string, lang: string): string;

/**
 * `vectors` son todos los vectores pegados, de `dim` números cada uno. Devuelve `[[índice, similitud]]`.
 */
export function search(query: Float32Array | number[], vectors: Float32Array | number[], dim: number, min_score: number): string;

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
    readonly memory: WebAssembly.Memory;
    readonly chunk_segments: (a: number, b: number) => [number, number, number, number];
    readonly chunk_text: (a: number, b: number) => [number, number];
    readonly compile_answer: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number) => [number, number, number, number];
    readonly prompt: (a: number, b: number, c: number, d: number, e: number, f: number) => [number, number, number, number];
    readonly search: (a: number, b: number, c: number, d: number, e: number, f: number) => [number, number];
    readonly __wbindgen_externrefs: WebAssembly.Table;
    readonly __wbindgen_malloc: (a: number, b: number) => number;
    readonly __wbindgen_realloc: (a: number, b: number, c: number, d: number) => number;
    readonly __wbindgen_free: (a: number, b: number, c: number) => void;
    readonly __externref_table_dealloc: (a: number) => void;
    readonly __wbindgen_start: () => void;
}

export type SyncInitInput = BufferSource | WebAssembly.Module;

/**
 * Instantiates the given `module`, which can either be bytes or
 * a precompiled `WebAssembly.Module`.
 *
 * @param {{ module: SyncInitInput }} module - Passing `SyncInitInput` directly is deprecated.
 *
 * @returns {InitOutput}
 */
export function initSync(module: { module: SyncInitInput } | SyncInitInput): InitOutput;

/**
 * If `module_or_path` is {RequestInfo} or {URL}, makes a request and
 * for everything else, calls `WebAssembly.instantiate` directly.
 *
 * @param {{ module_or_path: InitInput | Promise<InitInput> }} module_or_path - Passing `InitInput` directly is deprecated.
 *
 * @returns {Promise<InitOutput>}
 */
export default function __wbg_init (module_or_path?: { module_or_path: InitInput | Promise<InitInput> } | InitInput | Promise<InitInput>): Promise<InitOutput>;
