
/**
 * CodeScape3D - Estrategia B
 * Registro de operaciones y reconstrucción de estados.
 *
 * Objetivo:
 * Recuperar los mismos estados generados por sorting.js,
 * utilizando un registro secuencial de operaciones.
 *
 * Funcionalidades previstas:
 *
 * 1. Registrar el arreglo inicial.
 * 2. Registrar comparaciones.
 * 3. Registrar intercambios.
 * 4. Registrar escrituras sobre posiciones.
 * 5. Registrar cambios de metadatos visuales.
 * 6. Reconstruir el estado de un paso solicitado.
 *
 * Cada estado reconstruido debe contener:
 *
 * array, compare, swap, sorted, pivot, range,
 * line, message, comparisons, swaps.
 *
 * La estrategia no debe almacenar una copia completa
 * del arreglo por cada paso.
 *
 * Estado actual: especificación inicial.
 * Implementación y pruebas: pendientes.
 */

/**
 * Crea un registro de operaciones.
 * Guarda una única copia del arreglo inicial.
 */
export function createOperationLog(initialArray) {
  return {
    initialArray: [...initialArray],
    operations: [],
  };
}

/**
 * Añade una operación al registro.
 * No almacena una instantánea completa del arreglo.
 */
export function registerOperation(log, operation) {
  log.operations.push(operation);
}

/**
 * Reconstruye el arreglo aplicando las operaciones
 * registradas desde el estado inicial.
 *
 * operationCount indica cuántas operaciones aplicar.
 */
export function reconstructArray(log, operationCount) {
  if (
    !Number.isInteger(operationCount) ||
    operationCount < 0 ||
    operationCount > log.operations.length
  ) {
    throw new RangeError("Número de operaciones inválido");
  }

  const array = [...log.initialArray];

  for (let k = 0; k < operationCount; k++) {
    const op = log.operations[k];

    if (op.type === "swap") {
      [array[op.i], array[op.j]] =
        [array[op.j], array[op.i]];
    } else if (op.type === "write") {
      array[op.index] = op.value;
    } else if (op.type !== "compare" && op.type !== "frame") {
      throw new Error(`Operación desconocida: ${op.type}`);
    }
  }

  return array;
}

/**
 * Reconstruye el registro completo de un paso.
 * Los eventos "frame" contienen metadatos,
 * pero no una copia completa del arreglo.
 */
export function reconstructState(log, stepIndex) {
  if (!Number.isInteger(stepIndex) || stepIndex < 0) {
    throw new RangeError("Índice de paso inválido");
  }

  const array = [...log.initialArray];
  let currentStep = -1;

  for (const op of log.operations) {
    if (op.type === "swap") {
      [array[op.i], array[op.j]] =
        [array[op.j], array[op.i]];

    } else if (op.type === "write") {
      array[op.index] = op.value;

    } else if (op.type === "frame") {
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
          message: op.message ?? "",
          comparisons: op.comparisons ?? 0,
          swaps: op.swaps ?? 0,
        };
      }

    } else if (op.type !== "compare") {
      throw new Error(
        `Operación desconocida: ${op.type}`
      );
    }
  }

  throw new RangeError("Paso solicitado no disponible");
}

