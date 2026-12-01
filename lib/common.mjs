/**
 * Utilidades comunes del experimento ampliado.
 * Entradas deterministas (semilla fija) para que cada corrida sea reproducible.
 */
import {
  bubbleSort, selectionSort, insertionSort, mergeSort, quickSort
} from '../src/algorithms/sorting.js';
import { createOperationLog } from '../src/algorithms/operationRecorder.js';
import { buildCheckpoints } from '../src/algorithms/hybridRecorder.js';
import { generarRegistroDelta, buildCheckpointsDelta } from '../src/algorithms/deltaRecorder.js';

export const ALGORITMOS = {
  burbuja: bubbleSort,
  seleccion: selectionSort,
  insercion: insertionSort,
  mezcla: mergeSort,
  rapido: quickSort
};

export const TAMANOS = [10, 30, 100, 200, 500, 1000];
// Por encima de este tamaño no se construyen instantáneas completas (A):
// su tamaño se estima a partir de los tamaños medidos.
export const N_MAX_A = 500;
export const ESTRATEGIAS = ['A', 'B', 'C', 'BD', 'CD'];
export const PATRONES = ['inverso', 'aleatorio', 'casi_ordenado'];

// Generador congruencial lineal (mismos parámetros del ensayo exploratorio).
function lcg(seed) {
  let x = seed >>> 0;
  return () => {
    x = (1664525 * x + 1013904223) >>> 0;
    return x;
  };
}

export function semillaBase(n, patron) {
  return n * 1000 + (patron === 'aleatorio' ? 1 : patron === 'casi_ordenado' ? 501 : 0);
}

export function makeInput(n, patron, semilla) {
  const a = Array.from({ length: n }, (_, i) => i + 1);
  if (patron === 'inverso') return a.reverse();
  const next = lcg(semilla);
  if (patron === 'aleatorio') {
    // Fisher–Yates con LCG de semilla fija.
    for (let i = a.length - 1; i > 0; i--) {
      const j = next() % (i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  if (patron === 'casi_ordenado') {
    // Arreglo ordenado con max(1, round(5 % de n)) intercambios aleatorios.
    const swaps = Math.max(1, Math.round(0.05 * n));
    for (let s = 0; s < swaps; s++) {
      const i = next() % n;
      const j = next() % n;
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  throw new Error(`Patrón desconocido: ${patron}`);
}

export function kRaiz(estados) {
  return Math.max(1, Math.ceil(Math.sqrt(estados)));
}

/** Genera solo la estrategia pedida (evita construir A cuando no se necesita). */
export function generarUna(nombre, entrada, estrategia, k = null) {
  const ordenar = ALGORITMOS[nombre];
  if (!ordenar) throw new Error(`Algoritmo desconocido: ${nombre}`);
  if (estrategia === 'A') return ordenar([...entrada]);
  if (estrategia === 'B' || estrategia === 'C') {
    const B = createOperationLog(entrada);
    if (ordenar([...entrada], B, false).length !== 0) throw new Error('B no debe guardar instantáneas');
    if (estrategia === 'B') return B;
    const S = contarPasos(B);
    return buildCheckpoints(B, k ?? kRaiz(S));
  }
  const D = generarRegistroDelta(ordenar, entrada);
  if (estrategia === 'BD') return D;
  return buildCheckpointsDelta(D, k ?? kRaiz(contarPasos(D)));
}

export function contarPasos(log) {
  let s = 0;
  for (const op of log.operations) if (op.type === 'frame') s++;
  return s;
}

/** Genera todas las representaciones (A solo si n <= N_MAX_A). */
export function generar(nombre, entrada, k = null) {
  const n = entrada.length;
  const A = n <= N_MAX_A ? generarUna(nombre, entrada, 'A') : null;
  const B = generarUna(nombre, entrada, 'B');
  const S = contarPasos(B);
  const kk = k ?? kRaiz(S);
  const C = buildCheckpoints(B, kk);
  const BD = generarUna(nombre, entrada, 'BD');
  const CD = buildCheckpointsDelta(BD, kk);
  return { A, B, C, BD, CD, k: kk, S };
}

/** Tamaño JSON (UTF-8) sin construir la cadena completa (evita el límite de V8). */
export function bytesJSON(x) {
  if (Array.isArray(x)) {
    let t = 2;
    for (let i = 0; i < x.length; i++) t += bytesJSON(x[i]) + (i ? 1 : 0);
    return t;
  }
  if (x && typeof x === 'object' && (Array.isArray(x.operations) || Array.isArray(x.checkpoints))) {
    const shell = { ...x };
    let extra = 0;
    for (const key of ['operations', 'checkpoints']) {
      if (Array.isArray(x[key])) { shell[key] = []; extra += bytesJSON(x[key]) - 2; }
    }
    return Buffer.byteLength(JSON.stringify(shell), 'utf8') + extra;
  }
  return Buffer.byteLength(JSON.stringify(x), 'utf8');
}

/** Comparación rápida de dos estados (equivalente a deepStrictEqual para este formato). */
export function igualEstado(a, b) {
  const arrs = ['array', 'compare', 'swap', 'sorted'];
  for (const c of arrs) {
    const x = a[c], y = b[c];
    if (x.length !== y.length) return false;
    for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return false;
  }
  if ((a.range == null) !== (b.range == null)) return false;
  if (a.range && (a.range[0] !== b.range[0] || a.range[1] !== b.range[1] || a.range.length !== b.range.length)) return false;
  for (const c of ['pivot', 'line', 'message', 'comparisons', 'swaps']) if (a[c] !== b[c]) return false;
  return true;
}
