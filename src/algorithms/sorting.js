
/**
 * Helpers de ordenamiento (Figura 4 del documento).
 *
 * Cada algoritmo ejecuta el ordenamiento sobre una copia
 * y permite registrar los estados de su ejecución.
 *
 * Estrategia A:
 * Almacenamiento de instantáneas completas.
 *
 * Estrategia B:
 * Registro de operaciones para reconstruir estados.
 *
 * saveSnapshots:
 * true  = conservar instantáneas.
 * false = no conservar instantáneas.
 *
 * Record = {
 *   array: number[],
 *   compare: number[],
 *   swap: number[],
 *   sorted: number[],
 *   pivot: number | null,
 *   range: [number, number] | null,
 *   line: number,
 *   message: string,
 *   comparisons: number,
 *   swaps: number
 * }
 */

import { registerOperation } from './operationRecorder.js';


// =====================================================
// RECORDER: GESTIÓN DE ESTADOS
// =====================================================

class Recorder {
  constructor(array, operationLog = null, saveSnapshots = true) {
    this.a = [...array];
    this.steps = [];
    this.sorted = new Set();
    this.comparisons = 0;
    this.swaps = 0;

    // Registro opcional para la estrategia B.
    this.operationLog = operationLog;

    // Control del almacenamiento de instantáneas.
    this.saveSnapshots = saveSnapshots;
  }

  /**
   * Registra el estado actual.
   *
   * Estrategia A: guarda la instantánea completa.
   * Estrategia B: registra los metadatos del paso.
   */
  record({
    compare = [],
    swap = [],
    pivot = null,
    range = null,
    line = 0,
    message = ''
  } = {}) {

    // ESTRATEGIA A: INSTANTÁNEAS COMPLETAS
    if (this.saveSnapshots) {
      this.steps.push({
        array: [...this.a],
        compare,
        swap,
        sorted: [...this.sorted].sort((x, y) => x - y),
        pivot,
        range,
        line,
        message,
        comparisons: this.comparisons,
        swaps: this.swaps,
      });
    }

    // ESTRATEGIA B: REGISTRO DE METADATOS
    if (this.operationLog) {
      registerOperation(this.operationLog, {
        type: 'frame',
        compare: [...compare],
        swap: [...swap],
        sorted: [...this.sorted].sort((a, b) => a - b),
        pivot,
        range: range === null ? null : [...range],
        line,
        message,
        comparisons: this.comparisons,
        swaps: this.swaps
      });
    }
  }

  /**
   * Compara dos posiciones.
   */
  gt(i, j) {
    this.comparisons++;
    return this.a[i] > this.a[j];
  }

  /**
   * Intercambia dos posiciones.
   * Registra la operación si se proporciona operationLog.
   */
  exchange(i, j) {
    [this.a[i], this.a[j]] =
      [this.a[j], this.a[i]];

    this.swaps++;

    if (this.operationLog) {
      registerOperation(this.operationLog, {
        type: 'swap',
        i,
        j
      });
    }
  }

  /**
   * Escribe un valor en una posición.
   * Utilizado especialmente por Merge sort.
   */
  write(index, value) {
    this.a[index] = value;

    if (this.operationLog) {
      registerOperation(this.operationLog, {
        type: 'write',
        index,
        value
      });
    }
  }

  /**
   * Finaliza el algoritmo y registra el estado final.
   *
   * Si saveSnapshots es false, devuelve un arreglo
   * vacío, aunque el registro de operaciones exista.
   */
  finish(line) {
    for (let i = 0; i < this.a.length; i++) {
      this.sorted.add(i);
    }

    this.record({
      line,
      message: '¡Arreglo ordenado!'
    });

    return this.steps;
  }
}


// =====================================================
// 1. ORDENAMIENTO POR BURBUJA
// =====================================================

export function bubbleSort(
  array,
  operationLog = null,
  saveSnapshots = true
) {
  const r = new Recorder(
    array,
    operationLog,
    saveSnapshots
  );

  const n = r.a.length;

  r.record({
    line: 0,
    message: `Arreglo inicial de ${n} elementos.`
  });

  for (let i = 0; i < n - 1; i++) {
    let swapped = false;

    for (let j = 0; j < n - i - 1; j++) {

      r.record({
        compare: [j, j + 1],
        line: 2,
        message: `¿${r.a[j]} > ${r.a[j + 1]}?`
      });

      if (r.gt(j, j + 1)) {
        r.exchange(j, j + 1);
        swapped = true;

        r.record({
          swap: [j, j + 1],
          line: 3,
          message: `Sí: se intercambian ${r.a[j + 1]} y ${r.a[j]}.`
        });
      }
    }

    r.sorted.add(n - i - 1);

    r.record({
      line: 4,
      message: `${r.a[n - i - 1]} quedó en su posición final.`
    });

    if (!swapped) {
      r.record({
        line: 5,
        message: 'No hubo intercambios en la pasada: el arreglo ya está ordenado.'
      });

      break;
    }
  }

  return r.finish(6);
}


// =====================================================
// 2. ORDENAMIENTO POR SELECCIÓN
// =====================================================

export function selectionSort(
  array,
  operationLog = null,
  saveSnapshots = true
) {
  const r = new Recorder(
    array,
    operationLog,
    saveSnapshots
  );

  const n = r.a.length;

  r.record({
    line: 0,
    message: `Arreglo inicial de ${n} elementos.`
  });

  for (let i = 0; i < n - 1; i++) {
    let min = i;

    r.record({
      pivot: min,
      line: 1,
      message: `Se asume que el mínimo está en la posición ${i} (${r.a[i]}).`
    });

    for (let j = i + 1; j < n; j++) {

      r.record({
        compare: [min, j],
        pivot: min,
        line: 3,
        message: `¿${r.a[j]} < ${r.a[min]}?`
      });

      if (r.gt(min, j)) {
        min = j;

        r.record({
          pivot: min,
          line: 4,
          message: `Nuevo mínimo: ${r.a[min]}.`
        });
      }
    }

    if (min !== i) {
      r.exchange(i, min);

      r.record({
        swap: [i, min],
        line: 5,
        message: `Se coloca ${r.a[i]} en la posición ${i}.`
      });
    }

    r.sorted.add(i);
  }

  return r.finish(6);
}


// =====================================================
// 3. ORDENAMIENTO POR INSERCIÓN
// =====================================================

export function insertionSort(
  array,
  operationLog = null,
  saveSnapshots = true
) {
  const r = new Recorder(
    array,
    operationLog,
    saveSnapshots
  );

  const n = r.a.length;

  if (n > 0) {
    r.sorted.add(0);
  }

  r.record({
    line: 0,
    message: 'El primer elemento forma una parte ordenada de tamaño 1.'
  });

  for (let i = 1; i < n; i++) {

    r.record({
      pivot: i,
      line: 1,
      message: `Se toma ${r.a[i]} para insertarlo en la parte ordenada.`
    });

    let j = i;

    while (j > 0) {

      r.record({
        compare: [j - 1, j],
        line: 2,
        message: `¿${r.a[j - 1]} > ${r.a[j]}?`
      });

      if (!r.gt(j - 1, j)) {
        break;
      }

      r.exchange(j - 1, j);

      r.record({
        swap: [j - 1, j],
        line: 3,
        message: `Se desplaza ${r.a[j]} a la derecha.`
      });

      j--;
    }

    for (let k = 0; k <= i; k++) {
      r.sorted.add(k);
    }

    r.record({
      line: 4,
      message: `Los primeros ${i + 1} elementos están ordenados entre sí.`
    });
  }

  return r.finish(5);
}


// =====================================================
// 4. MERGE SORT
// =====================================================

export function mergeSort(
  array,
  operationLog = null,
  saveSnapshots = true
) {
  const r = new Recorder(
    array,
    operationLog,
    saveSnapshots
  );

  r.record({
    line: 0,
    message: 'Divide y vencerás: se parte el arreglo en mitades.'
  });

  function sort(lo, hi) {
    if (lo >= hi) {
      return;
    }

    const mid = Math.floor((lo + hi) / 2);

    r.record({
      range: [lo, hi],
      line: 1,
      message: `Dividir [${lo}..${hi}] en [${lo}..${mid}] y [${mid + 1}..${hi}].`
    });

    sort(lo, mid);
    sort(mid + 1, hi);

    merge(lo, mid, hi);
  }

  function merge(lo, mid, hi) {
    const left = r.a.slice(lo, mid + 1);
    const right = r.a.slice(mid + 1, hi + 1);

    let i = 0;
    let j = 0;
    let k = lo;

    r.record({
      range: [lo, hi],
      line: 4,
      message: `Combinar [${left.join(', ')}] con [${right.join(', ')}].`
    });

    while (i < left.length && j < right.length) {
      r.comparisons++;

      r.record({
        range: [lo, hi],
        compare: [k],
        line: 5,
        message: `¿${left[i]} (izquierda) ≤ ${right[j]} (derecha)?`
      });

      r.write(
        k,
        left[i] <= right[j] ? left[i++] : right[j++]
      );

      r.swaps++;

      r.record({
        range: [lo, hi],
        swap: [k],
        line: 6,
        message: `Se escribe ${r.a[k]} en la posición ${k}.`
      });

      k++;
    }

    while (i < left.length) {
      r.write(k, left[i++]);
      r.swaps++;

      r.record({
        range: [lo, hi],
        swap: [k],
        line: 7,
        message: `Se copia el resto de la izquierda: ${r.a[k]}.`
      });

      k++;
    }

    while (j < right.length) {
      r.write(k, right[j++]);
      r.swaps++;

      r.record({
        range: [lo, hi],
        swap: [k],
        line: 7,
        message: `Se copia el resto de la derecha: ${r.a[k]}.`
      });

      k++;
    }

    if (lo === 0 && hi === r.a.length - 1) {
      for (let x = lo; x <= hi; x++) {
        r.sorted.add(x);
      }
    }
  }

  sort(0, r.a.length - 1);

  return r.finish(8);
}


// =====================================================
// 5. QUICKSORT
// =====================================================

export function quickSort(
  array,
  operationLog = null,
  saveSnapshots = true
) {
  const r = new Recorder(
    array,
    operationLog,
    saveSnapshots
  );

  r.record({
    line: 0,
    message: 'Quicksort (partición de Lomuto, pivote = último elemento).'
  });

  function sort(lo, hi) {
    if (lo > hi) {
      return;
    }

    if (lo === hi) {
      r.sorted.add(lo);

      r.record({
        range: [lo, hi],
        line: 1,
        message: `Subarreglo de un elemento: ${r.a[lo]} ya está en su lugar.`
      });

      return;
    }

    const p = partition(lo, hi);

    sort(lo, p - 1);
    sort(p + 1, hi);
  }

  function partition(lo, hi) {
    r.record({
      range: [lo, hi],
      pivot: hi,
      line: 2,
      message: `Pivote: ${r.a[hi]}.`
    });

    let i = lo;

    for (let j = lo; j < hi; j++) {

      r.record({
        range: [lo, hi],
        pivot: hi,
        compare: [j, hi],
        line: 4,
        message: `¿${r.a[j]} < ${r.a[hi]}?`
      });

      if (r.gt(hi, j)) {

        if (i !== j) {
          r.exchange(i, j);

          r.record({
            range: [lo, hi],
            pivot: hi,
            swap: [i, j],
            line: 5,
            message: `Sí: ${r.a[i]} pasa a la zona de menores.`
          });
        }

        i++;
      }
    }

    if (i !== hi) {
      r.exchange(i, hi);
    }

    r.sorted.add(i);

    r.record({
      range: [lo, hi],
      swap: [i, hi],
      line: 6,
      message: `El pivote ${r.a[i]} queda en su posición final (${i}).`
    });

    return i;
  }

  sort(0, r.a.length - 1);

  return r.finish(7);
}


// =====================================================
// CATÁLOGO DE ALGORITMOS
// =====================================================

export const SORTING_ALGORITHMS = {
  bubble: {
    name: 'Burbuja',
    fn: bubbleSort,
    complexity: 'O(n²)',
    best: 'O(n)',
    stable: true,
    description: 'Recorre el arreglo comparando pares adyacentes e intercambiándolos si están desordenados. En cada pasada el mayor “burbujea” hasta el final.',
    code: [
      'procedimiento burbuja(A)',
      '  para i ← 0 hasta n−2',
      '    para j ← 0 hasta n−i−2: si A[j] > A[j+1]',
      '      intercambiar(A[j], A[j+1])',
      '  // A[n−i−1] queda en su posición final',
      '  si no hubo intercambios: terminar',
      'fin',
    ],
  },

  selection: {
    name: 'Selección',
    fn: selectionSort,
    complexity: 'O(n²)',
    best: 'O(n²)',
    stable: false,
    description: 'En cada pasada busca el mínimo de la parte no ordenada y lo coloca al inicio de esa parte.',
    code: [
      'procedimiento seleccion(A)',
      '  para i ← 0 hasta n−2: min ← i',
      '    para j ← i+1 hasta n−1',
      '      si A[j] < A[min]',
      '        min ← j',
      '    intercambiar(A[i], A[min])',
      'fin',
    ],
  },

  insertion: {
    name: 'Inserción',
    fn: insertionSort,
    complexity: 'O(n²)',
    best: 'O(n)',
    stable: true,
    description: 'Construye una parte ordenada a la izquierda e inserta cada nuevo elemento en su lugar, desplazando los mayores.',
    code: [
      'procedimiento insercion(A)',
      '  para i ← 1 hasta n−1: j ← i',
      '    mientras j > 0 y A[j−1] > A[j]',
      '      intercambiar(A[j−1], A[j]); j ← j−1',
      '  // A[0..i] ordenado',
      'fin',
    ],
  },

  merge: {
    name: 'Merge sort',
    fn: mergeSort,
    complexity: 'O(n log n)',
    best: 'O(n log n)',
    stable: true,
    description: 'Divide el arreglo en mitades hasta tener elementos sueltos y luego las combina en orden.',
    code: [
      'procedimiento mergesort(A, lo, hi)',
      '  si lo < hi: mid ← (lo+hi)/2',
      '    mergesort(A, lo, mid)',
      '    mergesort(A, mid+1, hi)',
      '    combinar(A, lo, mid, hi):',
      '      mientras haya elementos en ambas mitades',
      '        escribir el menor de los dos frentes',
      '      copiar los sobrantes',
      'fin',
    ],
  },

  quick: {
    name: 'Quicksort',
    fn: quickSort,
    complexity: 'O(n²)',
    best: 'O(n log n)',
    stable: false,
    description: 'Elige un pivote, deja los menores a su izquierda y los mayores a su derecha, y repite en cada lado.',
    code: [
      'procedimiento quicksort(A, lo, hi)',
      '  si lo ≥ hi: retornar',
      '  pivote ← A[hi]; i ← lo',
      '  para j ← lo hasta hi−1',
      '    si A[j] < pivote',
      '      intercambiar(A[i], A[j]); i ← i+1',
      '  intercambiar(A[i], A[hi]); quicksort ambos lados',
      'fin',
    ],
  },
};


// =====================================================
// GENERACIÓN DE ARREGLOS ALEATORIOS
// =====================================================

export function generateRandomArray(
  size = 12,
  min = 5,
  max = 99
) {
  return Array.from(
    { length: size },
    () => Math.floor(Math.random() * (max - min + 1)) + min
  );
}
