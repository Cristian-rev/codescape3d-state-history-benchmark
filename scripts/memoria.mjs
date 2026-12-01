/**
 * Experimento v3 - Parte 3: memoria retenida estimada (heapUsed).
 * Ejecutar con: node --expose-gc --max-old-space-size=8192 scripts/memoria.mjs <alg> <n> <patron> <A|B|C|BD|CD> <proceso>
 * Salida (stdout): algoritmo,n,patron,estrategia,proceso,copias,heap_inicial,heap_final,incremento,bytes_por_historial
 */
import { makeInput, semillaBase, generarUna, N_MAX_A, ESTRATEGIAS } from '../lib/common.mjs';

const [nombre, nTxt, patron, estrategia, procTxt] = process.argv.slice(2);
const n = Number(nTxt), proceso = Number(procTxt);
if (!global.gc) throw new Error('Ejecutar con --expose-gc');
if (!ESTRATEGIAS.includes(estrategia)) throw new Error('Estrategia no válida');
if (estrategia === 'A' && n > N_MAX_A) throw new Error(`A no se mide con n > ${N_MAX_A}`);

const entrada = makeInput(n, patron, semillaBase(n, patron));
const crear = () => generarUna(nombre, entrada, estrategia);

// Estimación inicial del tamaño de un historial para fijar el número de copias
// retenidas: hasta 100 copias, limitado a ~800 MB estimados de montículo.
global.gc(); global.gc();
const h0 = process.memoryUsage().heapUsed;
let una = crear();
global.gc(); global.gc();
const estimado = Math.max(1, process.memoryUsage().heapUsed - h0);
una = null;
const COPIAS = Math.max(1, Math.min(100, Math.floor(8e8 / estimado)));
const CALENTAMIENTO = Math.min(5, COPIAS);

for (let i = 0; i < CALENTAMIENTO; i++) crear();
globalThis.retenidos = [];
global.gc(); global.gc();
const inicial = process.memoryUsage().heapUsed;
for (let i = 0; i < COPIAS; i++) globalThis.retenidos.push(crear());
global.gc(); global.gc();
const final = process.memoryUsage().heapUsed;
const inc = final - inicial;
console.log([nombre, n, patron, estrategia, proceso, COPIAS, inicial, final, inc, (inc / COPIAS).toFixed(2)].join(','));
