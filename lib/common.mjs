/**
 * Utilidades comunes del experimento ampliado.
 * Entradas deterministas (semilla fija) para que cada corrida sea reproducible.
 */
import {
  bubbleSort, selectionSort, insertionSort, mergeSort, quickSort
} from '../src/algorithms/sorting.js';
import { createOperationLog } from '../src/algorithms/operationRecorder.js';
import { buildCheckpoints } from '../src/algorithms/hybridRecorder.js';

export const ALGORITMOS = {
  burbuja: bubbleSort,
  seleccion: selectionSort,
  insercion: insertionSort,
  mezcla: mergeSort,
  rapido: quickSort
};

export const TAMANOS = [10, 30, 100, 200];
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

/** Genera las tres representaciones a partir de la misma entrada. */
export function generar(nombre, entrada, k = null) {
  const ordenar = ALGORITMOS[nombre];
  if (!ordenar) throw new Error(`Algoritmo desconocido: ${nombre}`);
  const A = ordenar([...entrada]);
  const B = createOperationLog(entrada);
  const vacio = ordenar([...entrada], B, false);
  if (vacio.length !== 0) throw new Error('La estrategia B no debe guardar instantáneas');
  const kk = k ?? kRaiz(A.length);
  const C = buildCheckpoints(B, kk);
  return { A, B, C, k: kk };
}
