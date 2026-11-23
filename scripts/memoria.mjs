/**
 * Experimento ampliado - Parte 3: memoria retenida estimada (heapUsed).
 * Ejecutar con: node --expose-gc --max-old-space-size=4096 scripts/memoria.mjs <alg> <n> <patron> <A|B|C> <proceso>
 * Salida (stdout): algoritmo,n,patron,estrategia,proceso,copias,heap_inicial,heap_final,incremento,bytes_por_historial
 */
import { makeInput, semillaBase, generar } from '../lib/common.mjs';

const [nombre, nTxt, patron, estrategia, procTxt] = process.argv.slice(2);
const n = Number(nTxt), proceso = Number(procTxt);
if (!global.gc) throw new Error('Ejecutar con --expose-gc');
if (!['A', 'B', 'C'].includes(estrategia)) throw new Error('Estrategia no válida');

const entrada = makeInput(n, patron, semillaBase(n, patron));

// Número de historiales retenidos: hasta 100, limitado para no exceder ~600 MB
// estimados de montículo (mismo número para A, B y C en cada configuración).
const muestra = generar(nombre, entrada);
const bytesA = Buffer.byteLength(JSON.stringify(muestra.A), 'utf8');
const COPIAS = Math.max(3, Math.min(100, Math.floor(6e8 / (3 * bytesA))));
const CALENTAMIENTO = Math.min(20, COPIAS);

function crear() {
  const r = generar(nombre, entrada);
  return estrategia === 'A' ? r.A : estrategia === 'B' ? r.B : r.C;
}

for (let i = 0; i < CALENTAMIENTO; i++) crear();
globalThis.retenidos = [];
global.gc(); global.gc();
const inicial = process.memoryUsage().heapUsed;
for (let i = 0; i < COPIAS; i++) globalThis.retenidos.push(crear());
global.gc(); global.gc();
const final = process.memoryUsage().heapUsed;
const inc = final - inicial;
console.log([nombre, n, patron, estrategia, proceso, COPIAS, inicial, final, inc, (inc / COPIAS).toFixed(2)].join(','));
