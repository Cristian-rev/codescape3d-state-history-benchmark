/**
 * Experimento v3 - Parte 2: tiempo de recuperación de estados.
 * Un proceso por (algoritmo, n, patrón, proceso). Lo invoca ejecutar-todo.mjs.
 *
 * Uso: node --max-old-space-size=8192 scripts/tiempo.mjs <algoritmo> <n> <patron> <proceso> [ms_por_medicion]
 * Salida (stdout, CSV sin encabezado):
 *   algoritmo,n,patron,proceso,bloque,posicion,indice,estados,modalidad,operaciones,tiempo_us
 */
import { performance } from 'node:perf_hooks';
import { makeInput, semillaBase, generarUna, contarPasos, kRaiz, igualEstado, N_MAX_A } from '../lib/common.mjs';
import { reconstructState } from '../src/algorithms/operationRecorder.js';
import { buildCheckpoints, reconstructStateHybrid } from '../src/algorithms/hybridRecorder.js';
import { reconstructStateDelta, buildCheckpointsDelta, reconstructStateHybridDelta } from '../src/algorithms/deltaRecorder.js';

const [nombre, nTxt, patron, procTxt, msTxt] = process.argv.slice(2);
const n = Number(nTxt), proceso = Number(procTxt);
const MS = Number(msTxt ?? 100);
const CALENTAMIENTO = 250;       // llamadas máximas de calentamiento
const CALENTAMIENTO_MS = 300;    // o tiempo máximo de calentamiento

const entrada = makeInput(n, patron, semillaBase(n, patron));
const B = generarUna(nombre, entrada, 'B');
const S = contarPasos(B);
const k = kRaiz(S);
const C = buildCheckpoints(B, k);
const BD = generarUna(nombre, entrada, 'BD');
const CD = buildCheckpointsDelta(BD, k);
const A = n <= N_MAX_A ? generarUna(nombre, entrada, 'A') : null;

const posiciones = { inicial: 0, intermedia: Math.floor((S - 1) / 2), final: S - 1 };

// Copia independiente con la misma construcción que usan las reconstrucciones.
function copiaManual(e) {
  return {
    array: [...e.array], compare: [...e.compare], swap: [...e.swap], sorted: [...e.sorted],
    pivot: e.pivot, range: e.range == null ? null : [...e.range],
    line: e.line, message: e.message, comparisons: e.comparisons, swaps: e.swaps
  };
}

const modalidades = [];
if (A) {
  modalidades.push({ nombre: 'A_directa', acceder: i => A[i] });
  modalidades.push({ nombre: 'A_copia_manual', acceder: i => copiaManual(A[i]) });
}
modalidades.push({ nombre: 'B_reconstruida', acceder: i => reconstructState(B, i) });
modalidades.push({ nombre: 'C_hibrida', acceder: i => reconstructStateHybrid(C, i) });
modalidades.push({ nombre: 'BD_deltas', acceder: i => reconstructStateDelta(BD, i) });
modalidades.push({ nombre: 'CD_hibrida_deltas', acceder: i => reconstructStateHybridDelta(CD, i) });

// Comprobación previa: todas las modalidades devuelven el mismo estado.
for (const i of Object.values(posiciones)) {
  const ref = reconstructState(B, i);
  for (const m of modalidades) if (!igualEstado(m.acceder(i), ref)) throw new Error(`${m.nombre} difiere en ${i}`);
}

let control = 0;
function medir(acceder, indice) {
  const w0 = performance.now();
  for (let i = 0; i < CALENTAMIENTO && performance.now() - w0 < CALENTAMIENTO_MS; i++) control += acceder(indice).array[0] ?? 0;
  // Tamaño de lote: ~1 ms por lote, entre 1 y 100 llamadas.
  const t1 = performance.now(); control += acceder(indice).array[0] ?? 0;
  const una = Math.max(performance.now() - t1, 1e-4);
  const lote = Math.max(1, Math.min(100, Math.ceil(1 / una)));
  const inicio = performance.now();
  let ops = 0, t = 0;
  do {
    for (let i = 0; i < lote; i++) { control += acceder(indice).array[0] ?? 0; ops++; }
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
