/**
 * Experimento ampliado - Parte 1: equivalencia funcional y tamaño serializado.
 * Medidas deterministas: no requieren repeticiones ni procesos separados.
 *
 * Uso: node scripts/estructura.mjs [--rapido]
 * Salida: resultados/estructura.csv y resultados/barrido-k.csv
 */
import assert from 'node:assert/strict';
import { writeFileSync, mkdirSync } from 'node:fs';
import { ALGORITMOS, TAMANOS, PATRONES, makeInput, semillaBase, generar } from '../lib/common.mjs';
import { reconstructState } from '../src/algorithms/operationRecorder.js';
import { buildCheckpoints, reconstructStateHybrid } from '../src/algorithms/hybridRecorder.js';

const rapido = process.argv.includes('--rapido');
const SEMILLAS = rapido ? 2 : 10;
const KS = [8, 16, 32, 64, 128, 256];
const LIMITE_B_COMPLETO = 3000;
const MUESTRA_B = 1000;

const bytes = (x) => Buffer.byteLength(JSON.stringify(x), 'utf8');

// Reproducción secuencial completa: compara cada estado de A con el arreglo
// obtenido al aplicar el registro de B una sola vez (verificación exhaustiva).
function verificarSecuencial(A, B) {
  const arr = [...B.initialArray];
  let f = -1;
  for (const op of B.operations) {
    if (op.type === 'swap') [arr[op.i], arr[op.j]] = [arr[op.j], arr[op.i]];
    else if (op.type === 'write') arr[op.index] = op.value;
    else if (op.type === 'frame') {
      f++;
      assert.deepStrictEqual(arr, A[f].array);
      for (const c of ['compare', 'swap', 'sorted', 'pivot', 'range', 'line', 'message', 'comparisons', 'swaps']) {
        assert.deepStrictEqual(op[c] ?? (c === 'pivot' || c === 'range' ? null : c === 'line' || c === 'comparisons' || c === 'swaps' ? 0 : c === 'message' ? '' : []), A[f][c]);
      }
    }
  }
  assert.equal(f + 1, A.length);
}

function indicesB(S) {
  if (S <= LIMITE_B_COMPLETO) return Array.from({ length: S }, (_, i) => i);
  const set = new Set([0, S - 1]);
  for (let t = 0; t < MUESTRA_B; t++) set.add(Math.round((t * (S - 1)) / (MUESTRA_B - 1)));
  return [...set].sort((a, b) => a - b);
}

mkdirSync('resultados', { recursive: true });
const filas = [];
const barrido = [];
let estadosVerificadosB = 0, estadosVerificadosC = 0;

for (const nombre of Object.keys(ALGORITMOS)) {
  for (const n of (rapido ? [10, 30] : TAMANOS)) {
    for (const patron of PATRONES) {
      const reps = patron === 'inverso' ? 1 : SEMILLAS;
      for (let r = 0; r < reps; r++) {
        const semilla = semillaBase(n, patron) + r;
        const entrada = makeInput(n, patron, semilla);
        const { A, B, C, k } = generar(nombre, entrada);
        const S = A.length;
        const frames = B.operations.filter(o => o.type === 'frame').length;
        assert.equal(frames, S);
        for (const op of B.operations) assert.equal(Object.hasOwn(op, 'array'), false);

        // Equivalencia B
        const idx = indicesB(S);
        for (const i of idx) assert.deepStrictEqual(reconstructState(B, i), A[i]);
        verificarSecuencial(A, B);
        estadosVerificadosB += S;
        // Equivalencia C (todos los estados)
        for (let i = 0; i < S; i++) assert.deepStrictEqual(reconstructStateHybrid(C, i), A[i]);
        estadosVerificadosC += S;

        const bA = bytes(A), bB = bytes(B), bC = bytes(C);
        filas.push([nombre, n, patron, r, semilla, S, B.operations.length, B.operations.length - S,
          bA, bB, bC, k, C.checkpoints.length, idx.length === S ? 'completa' : `muestra_${idx.length}`].join(','));

        if (r === 0) {
          for (const kk of KS) {
            const Ck = buildCheckpoints(B, kk);
            barrido.push([nombre, n, patron, kk, S, bA, bB, bytes(Ck), Ck.checkpoints.length].join(','));
          }
        }
      }
      console.error(`ok ${nombre} n=${n} ${patron}`);
    }
  }
}

writeFileSync('resultados/estructura.csv',
  'algoritmo,n,patron,repeticion,semilla,estados,eventos_B,mutaciones_B,bytes_A,bytes_B,bytes_C,k_C,puntos_control_C,verificacion_B_reconstructState\n' + filas.join('\n') + '\n');
writeFileSync('resultados/barrido-k.csv',
  'algoritmo,n,patron,k,estados,bytes_A,bytes_B,bytes_C,puntos_control\n' + barrido.join('\n') + '\n');
console.log(`Historiales: ${filas.length}. Estados verificados B: ${estadosVerificadosB}; C: ${estadosVerificadosC}. Sin discrepancias.`);
