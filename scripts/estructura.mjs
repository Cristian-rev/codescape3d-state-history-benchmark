/**
 * Experimento v3 - Parte 1: equivalencia funcional y tamaño serializado.
 * Medidas deterministas (no dependen de la máquina).
 *
 * Uso: node --max-old-space-size=8192 scripts/estructura.mjs [--rapido]
 * Salida: resultados/estructura.csv y resultados/barrido-k.csv
 *
 * Equivalencia: en un solo recorrido secuencial se generan, paso a paso, el
 * estado de referencia (instantánea A cuando n <= 500; si no, el estado que
 * produce el registro original B, que en n <= 500 coincide con A) y el estado
 * del registro por deltas (BD). Se comparan en todos los pasos. Las
 * reconstrucciones con acceso aleatorio (B, C, BD, CD) se comparan en todos los
 * pasos cuando hay a lo sumo 200 000, y en una muestra en caso contrario.
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import {
  ALGORITMOS, TAMANOS, PATRONES, makeInput, semillaBase, generarUna, contarPasos, kRaiz,
  bytesJSON, igualEstado, N_MAX_A
} from '../lib/common.mjs';
import { reconstructState } from '../src/algorithms/operationRecorder.js';
import { buildCheckpoints, reconstructStateHybrid } from '../src/algorithms/hybridRecorder.js';
import {
  reconstructStateDelta, buildCheckpointsDelta, reconstructStateHybridDelta
} from '../src/algorithms/deltaRecorder.js';

const rapido = process.argv.includes('--rapido');
const arg = (k) => process.argv.find(a => a.startsWith(`--${k}=`))?.split('=')[1];
const TAM = arg('n') ? [Number(arg('n'))] : rapido ? [10, 30, 100] : TAMANOS;
const ALGS = arg('alg') ? [arg('alg')] : Object.keys(ALGORITMOS);
const PATS = arg('patron') ? [arg('patron')] : PATRONES;
const SALIDA = arg('salida') ?? 'resultados';
const semillas = (n) => (rapido ? 2 : n <= 200 ? 10 : 3);
const KS = [8, 16, 32, 64, 128, 256, 512, 1024];
const LIMITE_TODOS = 200000;
const MUESTRA_HIBRIDA = 2000;
const MUESTRA_COMPLETA = 200;

function* pasosOriginal(B) {
  const a = [...B.initialArray];
  for (const op of B.operations) {
    if (op.type === 'swap') { const t = a[op.i]; a[op.i] = a[op.j]; a[op.j] = t; }
    else if (op.type === 'write') a[op.index] = op.value;
    else if (op.type === 'frame') {
      yield {
        array: [...a], compare: [...op.compare], swap: [...op.swap], sorted: [...op.sorted],
        pivot: op.pivot ?? null, range: op.range == null ? null : [...op.range],
        line: op.line ?? 0, message: op.message ?? '', comparisons: op.comparisons ?? 0, swaps: op.swaps ?? 0
      };
    }
  }
}

function* pasosDelta(D) {
  const a = [...D.initialArray];
  const m = new Uint8Array(a.length);
  for (const op of D.operations) {
    if (op.type === 'swap') { const t = a[op.i]; a[op.i] = a[op.j]; a[op.j] = t; }
    else if (op.type === 'write') a[op.index] = op.value;
    else if (op.type === 'mark') m[op.index] = 1;
    else if (op.type === 'frame') {
      const sorted = [];
      for (let i = 0; i < m.length; i++) if (m[i]) sorted.push(i);
      yield {
        array: [...a], compare: [...op.compare], swap: [...op.swap], sorted,
        pivot: op.pivot ?? null, range: op.range == null ? null : [...op.range],
        line: op.line ?? 0, message: op.message ?? '', comparisons: op.comparisons ?? 0, swaps: op.swaps ?? 0
      };
    }
  }
}

function muestra(S, tam) {
  const set = new Set([0, S - 1]);
  for (let t = 0; t < tam; t++) set.add(Math.round((t * (S - 1)) / (tam - 1)));
  return set;
}

function fallo(msg) { throw new Error(`Discrepancia: ${msg}`); }

mkdirSync(SALIDA, { recursive: true });
const filas = [];
const barrido = [];
const tot = { secuencial: 0, hibrida: 0, completa: 0 };

for (const nombre of ALGS) {
  for (const n of TAM) {
    for (const patron of PATS) {
      const reps = patron === 'inverso' ? 1 : semillas(n);
      for (let r = 0; r < reps; r++) {
        const semilla = semillaBase(n, patron) + r;
        const entrada = makeInput(n, patron, semilla);
        // Fase 1: A (si n <= 500), registro original B y su híbrida C.
        let A = n <= N_MAX_A ? generarUna(nombre, entrada, 'A') : null;
        let B = generarUna(nombre, entrada, 'B');
        const S = contarPasos(B);
        const k = kRaiz(S);
        let C = buildCheckpoints(B, k);
        if (A && A.length !== S) fallo('número de pasos');
        for (const op of B.operations) if (Object.hasOwn(op, 'array')) fallo('B guarda arreglos');
        const todos = S <= LIMITE_TODOS;
        const setH = todos ? null : muestra(S, MUESTRA_HIBRIDA);
        if (setH) for (let c = 0; c * k < S; c++) { setH.add(c * k); if (c * k - 1 >= 0) setH.add(c * k - 1); }
        const setB = muestra(S, Math.min(MUESTRA_COMPLETA, S));
        let bytesA = 2;
        let f = 0;
        for (const ref of pasosOriginal(B)) {
          if (A && !igualEstado(ref, A[f])) fallo(`B vs A, paso ${f}`);
          bytesA += bytesJSON(ref) + (f ? 1 : 0);
          if ((todos || setH.has(f)) && !igualEstado(reconstructStateHybrid(C, f), ref)) fallo(`C, paso ${f}`);
          if (setB.has(f) && !igualEstado(reconstructState(B, f), ref)) fallo(`B acceso aleatorio, paso ${f}`);
          f++;
        }
        if (f !== S) fallo('pasos de B');
        if (A && bytesA !== bytesJSON(A)) fallo('tamaño de A');
        const filaB = { eventos: B.operations.length, bytesB: bytesJSON(B), bytesC: bytesJSON(C), pc: C.checkpoints.length };
        const barridoB = (r === 0 && patron === 'inverso' && (n === 200 || n === TAM[TAM.length - 1]))
          ? KS.map(kk => bytesJSON(buildCheckpoints(B, kk))) : null;
        A = null; B = null; C = null;

        // Fase 2: registro por deltas BD y su híbrida CD. La referencia es el
        // registro original reproducido al vuelo (sin guardarlo) mientras el
        // algoritmo se ejecuta de nuevo.
        const BD = generarUna(nombre, entrada, 'BD');
        const CD = buildCheckpointsDelta(BD, k);
        for (const op of BD.operations) if (Object.hasOwn(op, 'sorted') || Object.hasOwn(op, 'array')) fallo('BD guarda listas');
        const itD = pasosDelta(BD);
        const ra = [...entrada];
        let g = 0;
        const sumidero = { push(op) {
          if (op.type === 'swap') { const t = ra[op.i]; ra[op.i] = ra[op.j]; ra[op.j] = t; return; }
          if (op.type === 'write') { ra[op.index] = op.value; return; }
          if (op.type !== 'frame') return;
          const ref = { array: [...ra], compare: op.compare, swap: op.swap, sorted: op.sorted,
            pivot: op.pivot ?? null, range: op.range, line: op.line ?? 0, message: op.message ?? '',
            comparisons: op.comparisons ?? 0, swaps: op.swaps ?? 0 };
          if (!igualEstado(itD.next().value, ref)) fallo(`BD vs referencia, paso ${g}`);
          if ((todos || setH.has(g))) { if (!igualEstado(reconstructStateHybridDelta(CD, g), ref)) fallo(`CD, paso ${g}`); tot.hibrida++; }
          if (setB.has(g)) { if (!igualEstado(reconstructStateDelta(BD, g), ref)) fallo(`BD acceso aleatorio, paso ${g}`); tot.completa++; }
          g++;
        } };
        ALGORITMOS[nombre]([...entrada], { initialArray: [...entrada], operations: sumidero }, false);
        if (g !== S || !itD.next().done) fallo('pasos de BD');
        tot.secuencial += S;

        const marcas = BD.operations.filter(o => o.type === 'mark').length;
        filas.push([nombre, n, patron, r, semilla, S, filaB.eventos, filaB.eventos - S, BD.operations.length, marcas,
          bytesA, n <= N_MAX_A ? 'medido' : 'calculado', filaB.bytesB, filaB.bytesC, bytesJSON(BD), bytesJSON(CD),
          k, filaB.pc, todos ? 'todos' : `muestra_${setH.size}`].join(','));
        if (barridoB) KS.forEach((kk, t) => barrido.push([nombre, n, patron, kk, S, bytesA, filaB.bytesB, barridoB[t],
          bytesJSON(BD), bytesJSON(buildCheckpointsDelta(BD, kk))].join(',')));
      }
      console.error(`ok ${nombre} n=${n} ${patron}`);
    }
  }
}

writeFileSync(`${SALIDA}/estructura.csv`,
  'algoritmo,n,patron,repeticion,semilla,estados,eventos_B,mutaciones_B,eventos_BD,marcas_BD,' +
  'bytes_A,origen_bytes_A,bytes_B,bytes_C,bytes_BD,bytes_CD,k,puntos_control,verificacion_hibrida\n' +
  filas.join('\n') + '\n');
writeFileSync(`${SALIDA}/barrido-k.csv`,
  'algoritmo,n,patron,k,estados,bytes_A,bytes_B,bytes_C,bytes_BD,bytes_CD\n' + barrido.join('\n') + '\n');
console.log(`Historiales: ${filas.length}. Pasos comparados en secuencia: ${tot.secuencial}; ` +
  `reconstrucciones híbridas verificadas: ${tot.hibrida}; reconstrucciones completas: ${tot.completa}. ` +
  `A construido hasta n=${N_MAX_A}. Sin discrepancias.`);
