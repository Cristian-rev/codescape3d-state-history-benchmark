/**
 * Experimento ampliado - Parte 2: tiempo de recuperación de estados.
 * Un proceso por (algoritmo, n, patrón, proceso). Lo invoca ejecutar-todo.mjs.
 *
 * Uso: node scripts/tiempo.mjs <algoritmo> <n> <patron> <proceso> [ms_por_medicion]
 * Salida (stdout, CSV sin encabezado):
 *   algoritmo,n,patron,proceso,bloque,posicion,indice,estados,modalidad,operaciones,tiempo_us
 */
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { makeInput, semillaBase, generar } from '../lib/common.mjs';
import { reconstructState } from '../src/algorithms/operationRecorder.js';
import { reconstructStateHybrid } from '../src/algorithms/hybridRecorder.js';

const [nombre, nTxt, patron, procTxt, msTxt] = process.argv.slice(2);
const n = Number(nTxt), proceso = Number(procTxt);
const MS = Number(msTxt ?? 100);
const CALENTAMIENTO = 250;
const LOTE = 100;

const entrada = makeInput(n, patron, semillaBase(n, patron));
const { A, B, C } = generar(nombre, entrada);
const S = A.length;

const posiciones = {
  inicial: 0,
  intermedia: Math.floor((S - 1) / 2),
  final: S - 1
};
for (const i of Object.values(posiciones)) {
  assert.deepStrictEqual(reconstructState(B, i), A[i]);
  assert.deepStrictEqual(reconstructStateHybrid(C, i), A[i]);
}

const modalidades = [
  { nombre: 'A_directa', acceder: i => A[i] },
  { nombre: 'A_copia', acceder: i => structuredClone(A[i]) },
  { nombre: 'A_copia_manual', acceder: i => copiaManual(A[i]) },
  { nombre: 'B_reconstruida', acceder: i => reconstructState(B, i) },
  { nombre: 'C_hibrida', acceder: i => reconstructStateHybrid(C, i) }
];

// Copia independiente con la misma construcción que usan B y C
// (arreglos copiados con spread), para comparar en igualdad de condiciones.
function copiaManual(e) {
  return {
    array: [...e.array],
    compare: [...e.compare],
    swap: [...e.swap],
    sorted: [...e.sorted],
    pivot: e.pivot,
    range: e.range == null ? null : [...e.range],
    line: e.line,
    message: e.message,
    comparisons: e.comparisons,
    swaps: e.swaps
  };
}
for (const i of Object.values(posiciones)) assert.deepStrictEqual(copiaManual(A[i]), A[i]);

let control = 0;
function medir(acceder, indice) {
  for (let i = 0; i < CALENTAMIENTO; i++) control += acceder(indice).array[0] ?? 0;
  const inicio = performance.now();
  let ops = 0, t = 0;
  do {
    for (let i = 0; i < LOTE; i++) { control += acceder(indice).array[0] ?? 0; ops++; }
    t = performance.now() - inicio;
  } while (t < MS);
  return { ops, us: (t * 1000) / ops };
}

for (let bloque = 1; bloque <= 3; bloque++) {
  for (const [posicion, indice] of Object.entries(posiciones)) {
    const orden = modalidades.map((_, i) => modalidades[(i + bloque - 1) % modalidades.length]);
    for (const m of orden) {
      const r = medir(m.acceder, indice);
      console.log([nombre, n, patron, proceso, bloque, posicion, indice, S, m.nombre, r.ops, r.us.toFixed(6)].join(','));
    }
  }
}
console.error('control', control);
