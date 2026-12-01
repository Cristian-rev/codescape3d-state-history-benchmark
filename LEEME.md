# Experimento v3 — CodeScape3D: historiales de estado con tamaños mayores

Compara cinco formas de guardar el historial de pasos del visualizador:

| Código | Estrategia |
|---|---|
| A  | Instantáneas completas (una copia del estado por paso) |
| B  | Registro de operaciones original de CodeScape3D (copia la lista de ordenados en cada paso) |
| C  | B + puntos de control cada ⌈√S⌉ pasos |
| BD | Registro con metadatos por deltas (cada posición ordenada se registra una sola vez) |
| CD | BD + puntos de control cada ⌈√S⌉ pasos |

Tamaños: 10, 30, 100, 200, 500 y 1000. Las instantáneas A se construyen hasta n = 500;
para n = 1000 su tamaño JSON se calcula paso a paso sin guardarlas.

## Requisitos
- Node.js 22 o superior (se usó 24).
- 16 GB de RAM. Cerrar otros programas pesados durante la corrida.

## Cómo correrlo (en la Terminal)
```bash
cd ~/Downloads/codescape3d-experimento-v3
node scripts/ejecutar-todo.mjs --rapido      # prueba corta (~6 min)
rm -rf resultados                              # borrar la prueba
caffeinate -i node scripts/ejecutar-todo.mjs   # corrida completa (~7,6 h)
```
Si se interrumpe, ejecutar de nuevo el último comando: continúa donde quedó.

## Resultados
Carpeta `resultados/`: `estructura.csv`, `barrido-k.csv`, `tiempo-crudo.csv`,
`memoria-cruda.csv` y `entorno.txt`. Comprimir la carpeta y enviarla.
