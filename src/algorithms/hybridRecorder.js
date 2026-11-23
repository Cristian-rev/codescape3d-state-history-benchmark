/**
 * CodeScape3D - Estrategia C (híbrida)
 * Registro de operaciones (estrategia B) + puntos de control periódicos.
 *
 * Cada k pasos visibles se guarda una copia del arreglo y la posición del
 * marcador "frame" correspondiente. Para recuperar el paso j se parte del
 * punto de control más cercano por debajo (floor(j / k)) y se reproducen
 * solo las operaciones posteriores.
 */

export function buildCheckpoints(log, k) {
  if (!Number.isInteger(k) || k < 1) {
    throw new RangeError('k debe ser un entero positivo');
  }
  const array = [...log.initialArray];
  const checkpoints = [];
  let frame = -1;
  const ops = log.operations;
  for (let i = 0; i < ops.length; i++) {
    const op = ops[i];
    if (op.type === 'swap') {
      [array[op.i], array[op.j]] = [array[op.j], array[op.i]];
    } else if (op.type === 'write') {
      array[op.index] = op.value;
    } else if (op.type === 'frame') {
      frame++;
      if (frame % k === 0) {
        checkpoints.push({ frame, op: i, array: [...array] });
      }
    } else if (op.type !== 'compare') {
      throw new Error(`Operación desconocida: ${op.type}`);
    }
  }
  return {
    initialArray: log.initialArray,
    operations: log.operations,
    k,
    checkpoints
  };
}

export function reconstructStateHybrid(hlog, stepIndex) {
  if (!Number.isInteger(stepIndex) || stepIndex < 0) {
    throw new RangeError('Índice de paso inválido');
  }
  const c = Math.floor(stepIndex / hlog.k);
  const cp = hlog.checkpoints[c];
  if (!cp) {
    throw new RangeError('Paso solicitado no disponible');
  }
  const array = [...cp.array];
  let currentStep = cp.frame - 1;
  const ops = hlog.operations;
  for (let i = cp.op; i < ops.length; i++) {
    const op = ops[i];
    if (op.type === 'swap') {
      [array[op.i], array[op.j]] = [array[op.j], array[op.i]];
    } else if (op.type === 'write') {
      array[op.index] = op.value;
    } else if (op.type === 'frame') {
      currentStep++;
      if (currentStep === stepIndex) {
        return {
          array: [...array],
          compare: [...(op.compare ?? [])],
          swap: [...(op.swap ?? [])],
          sorted: [...(op.sorted ?? [])],
          pivot: op.pivot ?? null,
          range: op.range == null ? null : [...op.range],
          line: op.line ?? 0,
          message: op.message ?? '',
          comparisons: op.comparisons ?? 0,
          swaps: op.swaps ?? 0
        };
      }
    } else if (op.type !== 'compare') {
      throw new Error(`Operación desconocida: ${op.type}`);
    }
  }
  throw new RangeError('Paso solicitado no disponible');
}
