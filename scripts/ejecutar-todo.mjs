/**
 * Orquestador del experimento ampliado.
 * Uso:  node scripts/ejecutar-todo.mjs            (experimento completo)
 *       node scripts/ejecutar-todo.mjs --rapido   (prueba corta, ~2 min)
 * Requiere Node.js 24 o superior. No necesita dependencias externas.
 * Resultados en la carpeta resultados/.
 */
import { spawnSync } from 'node:child_process';
import { writeFileSync, appendFileSync, mkdirSync } from 'node:fs';
import os from 'node:os';
import { ALGORITMOS, TAMANOS, PATRONES } from '../lib/common.mjs';

const rapido = process.argv.includes('--rapido');
const soloTiempo = process.argv.includes('--solo-tiempo');
const PROCESOS = rapido ? 2 : 10;
const MS = rapido ? 20 : 100;
const tam = rapido ? [10, 30] : TAMANOS;
mkdirSync('resultados', { recursive: true });

function correr(args) {
  const r = spawnSync(process.execPath, args, { encoding: 'utf8', maxBuffer: 1 << 26 });
  if (r.status !== 0) {
    console.error(r.stderr);
    throw new Error(`Falló: node ${args.join(' ')}`);
  }
  return r.stdout;
}

// Entorno
writeFileSync(soloTiempo ? 'resultados/entorno-tiempo.txt' : 'resultados/entorno.txt', [
  `fecha: ${new Date().toISOString()}`,
  `node: ${process.version}`,
  `plataforma: ${os.platform()} ${os.release()} ${os.arch()}`,
  `cpu: ${os.cpus()[0]?.model} x${os.cpus().length}`,
  `memoria_total_bytes: ${os.totalmem()}`,
  `modo: ${rapido ? 'rapido' : 'completo'}${soloTiempo ? ' (solo tiempo, con A_copia_manual)' : ''}`
].join('\n') + '\n');

// 1. Estructura y equivalencia (determinista)
if (!soloTiempo) {
  console.log('1/3 Equivalencia y tamaño JSON...');
  console.log(correr(['scripts/estructura.mjs', ...(rapido ? ['--rapido'] : [])]).trim());
}

// 2. Tiempo
const ft = 'resultados/tiempo-crudo.csv';
writeFileSync(ft, 'algoritmo,n,patron,proceso,bloque,posicion,indice,estados,modalidad,operaciones,tiempo_us\n');
const configs = [];
for (const a of Object.keys(ALGORITMOS)) for (const n of tam) for (const p of PATRONES) configs.push([a, n, p]);
let hecho = 0;
const t0 = Date.now();
for (let proc = 1; proc <= PROCESOS; proc++) {
  for (const [a, n, p] of configs) {
    appendFileSync(ft, correr(['scripts/tiempo.mjs', a, String(n), p, String(proc), String(MS)]));
    hecho++;
    if (hecho % 20 === 0) {
      const min = (Date.now() - t0) / 60000;
      console.log(`2/3 Tiempo: ${hecho}/${configs.length * PROCESOS} procesos (${min.toFixed(1)} min)`);
    }
  }
}

// 3. Memoria
if (soloTiempo) {
  console.log(`Listo en ${((Date.now() - t0) / 60000).toFixed(1)} min. Archivo: resultados/tiempo-crudo.csv`);
  process.exit(0);
}
const fm = 'resultados/memoria-cruda.csv';
writeFileSync(fm, 'algoritmo,n,patron,estrategia,proceso,copias,heap_inicial,heap_final,incremento,bytes_por_historial\n');
hecho = 0;
for (let proc = 1; proc <= PROCESOS; proc++) {
  for (const [a, n, p] of configs) {
    for (const e of ['A', 'B', 'C']) {
      appendFileSync(fm, correr(['--expose-gc', '--max-old-space-size=4096', 'scripts/memoria.mjs', a, String(n), p, e, String(proc)]));
      hecho++;
    }
  }
  console.log(`3/3 Memoria: proceso ${proc}/${PROCESOS} completo`);
}
console.log(`Listo en ${((Date.now() - t0) / 60000).toFixed(1)} min. Archivos en resultados/.`);
