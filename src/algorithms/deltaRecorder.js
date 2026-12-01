/**
 * CodeScape3D - Registro de operaciones con metadatos por deltas (estrategias B_delta y C_delta).
 *
 * El registro original (estrategia B) copia en cada marcador "frame" la lista
 * completa de posiciones ya ordenadas. Esa lista solo crece durante la
 * ejecución, de modo que basta con registrar cada posición una vez, en el
 * momento en que se marca como ordenada (evento "mark").
 *
 * El registro se construye sin modificar sorting.js: el ordenamiento escribe en
 * un sumidero que recibe los eventos del registro original y los traduce al
 * formato por deltas en línea, sin retener la lista completa de cada paso.
 */

/** Ejecuta un algoritmo de sorting.js y devuelve su registro por deltas. */
export function generarRegistroDelta(ordenar, entrada) {
  const n = entrada.length;
  const marcado = new Uint8Array(n);
  let cuenta = 0;
  const ops = [];
  const sumidero = {
    push(op) {
      if (op.type === 'frame') {
        const s = op.sorted ?? [];
        if (s.length < cuenta) throw new Error('La lista de ordenados decreció');
        if (s.length > cuenta) {
          for (const x of s) {
            if (!marcado[x]) { marcado[x] = 1; cuenta++; ops.push({ type: 'mark', index: x }); }
          }
          if (cuenta !== s.length) throw new Error('Lista de ordenados inconsistente');
        }
        ops.push({
          type: 'frame',
          compare: op.compare,
          swap: op.swap,
          pivot: op.pivot,
          range: op.range,
          line: op.line,
          message: op.message,
          comparisons: op.comparisons,
          swaps: op.swaps
        });
      } else {
        ops.push(op);
      }
    }
  };
  const logRecepcion = { initialArray: [...entrada], operations: sumidero };
  const vacio = ordenar([...entrada], logRecepcion, false);
  if (vacio.length !== 0) throw new Error('No debe guardar instantáneas');
  return { initialArray: [...entrada], operations: ops };
}

function listaOrdenados(marcado) {
  const out = [];
  for (let i = 0; i < marcado.length; i++) if (marcado[i]) out.push(i);
  return out;
}

function estado(array, marcado, op) {
  return {
    array: [...array],
    compare: [...(op.compare ?? [])],
    swap: [...(op.swap ?? [])],
    sorted: listaOrdenados(marcado),
    pivot: op.pivot ?? null,
    range: op.range == null ? null : [...op.range],
    line: op.line ?? 0,
    message: op.message ?? '',
    comparisons: op.comparisons ?? 0,
    swaps: op.swaps ?? 0
  };
}

function aplicar(array, marcado, op) {
  if (op.type === 'swap') {
    const t = array[op.i]; array[op.i] = array[op.j]; array[op.j] = t;
  } else if (op.type === 'write') {
    array[op.index] = op.value;
  } else if (op.type === 'mark') {
    marcado[op.index] = 1;
  } else if (op.type !== 'frame' && op.type !== 'compare') {
    throw new Error(`Operación desconocida: ${op.type}`);
  }
}

/** Estrategia B_delta: reconstrucción desde el estado inicial. */
export function reconstructStateDelta(log, stepIndex) {
  if (!Number.isInteger(stepIndex) || stepIndex < 0) throw new RangeError('Índice de paso inválido');
  const array = [...log.initialArray];
  const marcado = new Uint8Array(array.length);
  let paso = -1;
  for (const op of log.operations) {
    if (op.type === 'frame') {
      paso++;
      if (paso === stepIndex) return estado(array, marcado, op);
    } else {
      aplicar(array, marcado, op);
    }
  }
  throw new RangeError('Paso solicitado no disponible');
}

/** Estrategia C_delta: puntos de control cada k pasos (arreglo + ordenados). */
export function buildCheckpointsDelta(log, k) {
  if (!Number.isInteger(k) || k < 1) throw new RangeError('k debe ser un entero positivo');
  const array = [...log.initialArray];
  const marcado = new Uint8Array(array.length);
  const checkpoints = [];
  let frame = -1;
  const ops = log.operations;
  for (let i = 0; i < ops.length; i++) {
    const op = ops[i];
    if (op.type === 'frame') {
      frame++;
      if (frame % k === 0) checkpoints.push({ frame, op: i, array: [...array], sorted: listaOrdenados(marcado) });
    } else {
      aplicar(array, marcado, op);
    }
  }
  return { initialArray: log.initialArray, operations: log.operations, k, checkpoints };
}

export function reconstructStateHybridDelta(hlog, stepIndex) {
  if (!Number.isInteger(stepIndex) || stepIndex < 0) throw new RangeError('Índice de paso inválido');
  const cp = hlog.checkpoints[Math.floor(stepIndex / hlog.k)];
  if (!cp) throw new RangeError('Paso solicitado no disponible');
  const array = [...cp.array];
  const marcado = new Uint8Array(array.length);
  for (const x of cp.sorted) marcado[x] = 1;
  let paso = cp.frame - 1;
  const ops = hlog.operations;
  for (let i = cp.op; i < ops.length; i++) {
    const op = ops[i];
    if (op.type === 'frame') {
      paso++;
      if (paso === stepIndex) return estado(array, marcado, op);
    } else {
      aplicar(array, marcado, op);
    }
  }
  throw new RangeError('Paso solicitado no disponible');
}
