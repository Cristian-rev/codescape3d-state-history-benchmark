/**
 * Orquestador del experimento v3.
 * Uso:  node scripts/ejecutar-todo.mjs            (experimento completo, varias horas)
 *       node scripts/ejecutar-todo.mjs --rapido   (prueba corta, ~5 min)
 * Si la corrida se interrumpe, volver a ejecutar el mismo comando:
 * continúa donde quedó (no repite lo que ya está en resultados/).
 * Requiere Node.js 22 o superior y 16 GB de RAM. Sin dependencias externas.
 */
import { spawnSync } from 'node:child_process';
import { writeFileSync, appendFileSync, mkdirSync, existsSync, readFileSync } from 'node:fs';
import os from 'node:os';
import { ALGORITMOS, TAMANOS, PATRONES, N_MAX_A } from '../lib/common.mjs';

const rapido = process.argv.includes('--rapido');
const PROC_TIEMPO = rapido ? 2 : 10;
const PROC_MEM = (n) => (rapido ? 2 : n <= 200 ? 10 : 5);
const MS = rapido ? 20 : 100;
const tam = rapido ? [10, 30, 100] : TAMANOS;
const HEAP = '--max-old-space-size=8192';
mkdirSync('resultados', { recursive: true });

function correr(args) {
  const r = spawnSync(process.execPath, args, { encoding: 'utf8', maxBuffer: 1 << 26 });
  if (r.status !== 0) {
    console.error(r.stderr);
    throw new Error(`Falló: node ${args.join(' ')}`);
  }
  return r.stdout;
}

function hechos(archivo, encabezado, claveDe) {
  if (!existsSync(archivo)) { writeFileSync(archivo, encabezado + '\n'); return new Set(); }
  const s = new Set();
  for (const l of readFileSync(archivo, 'utf8').trim().split('\n').slice(1)) if (l) s.add(claveDe(l.split(',')));
  return s;
}

const t0 = Date.now();
const min = () => ((Date.now() - t0) / 60000).toFixed(1);

appendFileSync('resultados/entorno.txt', [
  `fecha: ${new Date().toISOString()}`,
  `node: ${process.version}`,
  `plataforma: ${os.platform()} ${os.release()} ${os.arch()}`,
  `cpu: ${os.cpus()[0]?.model} x${os.cpus().length}`,
  `memoria_total_bytes: ${os.totalmem()}`,
  `modo: ${rapido ? 'rapido' : 'completo'}`, ''
].join('\n'));

// 1. Estructura y equivalencia (determinista)
if (!existsSync('resultados/estructura.csv')) {
  console.log(`1/3 Equivalencia y tamaño JSON (puede tardar ~1 h)...`);
  console.log(correr([HEAP, 'scripts/estructura.mjs', ...(rapido ? ['--rapido'] : [])]).trim());
} else {
  console.log('1/3 Equivalencia: ya estaba hecha.');
}

// 2. Tiempo
const configs = [];
for (const a of Object.keys(ALGORITMOS)) for (const n of tam) for (const p of PATRONES) configs.push([a, n, p]);
const ft = 'resultados/tiempo-crudo.csv';
const doneT = hechos(ft, 'algoritmo,n,patron,proceso,bloque,posicion,indice,estados,modalidad,operaciones,tiempo_us',
  c => `${c[0]}|${c[1]}|${c[2]}|${c[3]}`);
const totalT = configs.length * PROC_TIEMPO;
let i = 0;
for (let proc = 1; proc <= PROC_TIEMPO; proc++) {
  for (const [a, n, p] of configs) {
    i++;
    if (doneT.has(`${a}|${n}|${p}|${proc}`)) continue;
    appendFileSync(ft, correr([HEAP, 'scripts/tiempo.mjs', a, String(n), p, String(proc), String(MS)]));
    if (i % 10 === 0) console.log(`2/3 Tiempo: ${i}/${totalT} procesos (${min()} min)`);
  }
}

// 3. Memoria
const fm = 'resultados/memoria-cruda.csv';
const doneM = hechos(fm, 'algoritmo,n,patron,estrategia,proceso,copias,heap_inicial,heap_final,incremento,bytes_por_historial',
  c => `${c[0]}|${c[1]}|${c[2]}|${c[3]}|${c[4]}`);
let j = 0;
for (const [a, n, p] of configs) {
  const estr = n <= N_MAX_A ? ['A', 'B', 'C', 'BD', 'CD'] : ['B', 'C', 'BD', 'CD'];
  for (let proc = 1; proc <= PROC_MEM(n); proc++) {
    for (const e of estr) {
      if (doneM.has(`${a}|${n}|${p}|${e}|${proc}`)) continue;
      appendFileSync(fm, correr(['--expose-gc', HEAP, 'scripts/memoria.mjs', a, String(n), p, e, String(proc)]));
    }
  }
  j++;
  console.log(`3/3 Memoria: ${j}/${configs.length} configuraciones (${min()} min)`);
}
console.log(`Listo en ${min()} min. Archivos en resultados/.`);
