# Experimento ampliado – CodeScape3D (gestión de estados)

Compara tres estrategias para conservar y recuperar los estados de un visualizador de algoritmos de ordenamiento:

- **A**: instantáneas completas (un estado entero por paso).
- **B**: registro de operaciones con reconstrucción desde el estado inicial.
- **C**: estrategia híbrida. Es el registro de B más puntos de control cada k = ⌈√S⌉ pasos (S = número de estados). La reconstrucción parte del punto de control más cercano.

Condiciones: 5 algoritmos (burbuja, selección, inserción, Merge sort, Quicksort), 4 tamaños (n = 10, 30, 100, 200) y 3 tipos de entrada (inversa, aleatoria y casi ordenada con un 5 % de intercambios). Las entradas son deterministas: se generan con semilla fija.

## Requisitos

- Node.js 24 (la misma versión del experimento original). No necesita `npm install`.
- Equipo conectado a la corriente, con las demás aplicaciones cerradas.

## Cómo ejecutarlo (macOS)

Abre la Terminal en esta carpeta y ejecuta:

```bash
node --version                           # debe mostrar v24.x
node scripts/ejecutar-todo.mjs --rapido  # prueba corta (~2 min)
```

Si la prueba termina con `Listo`, lanza el experimento completo. `caffeinate -i` evita que el Mac entre en reposo mientras corre:

```bash
caffeinate -i node scripts/ejecutar-todo.mjs
```

Dura aproximadamente entre 60 y 90 minutos. No uses el equipo mientras corre.

## Qué entregar

Comprime la carpeta `resultados/` y compártela. Contiene:

- `entorno.txt`: datos del equipo y versión de Node.
- `estructura.csv`: equivalencia y tamaño JSON (420 historiales).
- `barrido-k.csv`: tamaño de C con distintos valores de k.
- `tiempo-crudo.csv`: 10 procesos × 3 bloques × 3 posiciones × 4 modalidades.
- `memoria-cruda.csv`: incremento de `heapUsed` por historial (10 procesos).

El análisis estadístico (`analisis/analizar.py`) se ejecuta después sobre esos archivos. Calcula medianas, intervalos de confianza *bootstrap* al 95 %, la prueba de Wilcoxon pareada con corrección de Holm y la regresión del tiempo de B frente al número de eventos.

## Segunda corrida (solo tiempo)

Agrega la modalidad `A_copia_manual`: una copia independiente construida igual que en B y C (arreglos copiados con *spread*). Sirve para comparar en igualdad de condiciones, porque `structuredClone` es mucho más lento que una copia directa.

```bash
caffeinate -i node scripts/ejecutar-todo.mjs --solo-tiempo
```

Dura unos 45–50 minutos. Solo reemplaza `resultados/tiempo-crudo.csv`; los demás archivos no se tocan.
