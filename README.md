# CodeScape3D state-history benchmark (v2.0.0)

Code and data for the article *Delta-encoded operation logs with checkpoints for step histories in algorithm visualizers: an empirical study* (C. C. Revueltas Correa, Universidad de Córdoba; submitted to *Science of Computer Programming*).

The benchmark compares five ways of storing the step history of a sorting-algorithm visualizer:

- **A**: full snapshots (one complete state per step);
- **B**: the operation log of the original CodeScape3D recorder (mutations plus `frame` markers that repeat the list of sorted positions);
- **C**: B with array checkpoints every k = ⌈√S⌉ frames;
- **BD**: delta-encoded log, in which each sorted position is recorded once by a `mark` event and frames carry no list;
- **CD**: BD with checkpoints (array copy plus sorted list).

Conditions: 5 algorithms (bubble, selection, insertion, merge sort, Quicksort), n = 10, 30, 100, 200, 500, 1000, and reversed, random and nearly sorted inputs with fixed seeds (490 histories, 16,790,460 states).

## Contents

| Path | Description |
|---|---|
| `src/algorithms/sorting.js`, `operationRecorder.js` | Sorting module and recorder of the original CodeScape3D application (unchanged) |
| `src/algorithms/hybridRecorder.js` | Checkpoints for B (strategy C) |
| `src/algorithms/deltaRecorder.js` | Delta-encoded log (BD) and its checkpoints (CD) |
| `lib/common.mjs` | Input generation, history construction, streaming JSON size |
| `scripts/estructura.mjs` | Equivalence checks and serialized size, incl. checkpoint-interval sweep |
| `scripts/memoria.mjs` | Retained heap (`--expose-gc`) |
| `scripts/tiempo.mjs` | Retrieval time (6 modes, 3 positions) |
| `scripts/ejecutar-todo.mjs` | Runs the whole benchmark (`--rapido` for a short test; resumable) |
| `analisis/analizar.py` | Statistics: medians, bootstrap CIs, Wilcoxon, Benjamini–Hochberg, regressions, frame budget |
| `analisis/figuras.py` | Figures 3–7 of the article |
| `data/` | Raw measurements (`*.csv`, `entorno.txt`) and analysis outputs (`data/analisis/`) |
| `figures/` | Figures 2–7 as used in the article |
| `LEEME.md` | Step-by-step run instructions (Spanish) |

## Running

Requires Node.js 24 (no dependencies) and Python 3 with pandas, numpy, scipy and matplotlib.

```bash
node scripts/ejecutar-todo.mjs --rapido               # short test (~6 min)
caffeinate -i node scripts/ejecutar-todo.mjs          # full run (~7.6 h on the reference machine; caffeinate is macOS only)
python3 analisis/analizar.py resultados
python3 analisis/figuras.py resultados figuras
```

The published measurements were taken on 30 November 2026 on a 2019 MacBook Pro (Intel Core i7-9750H, 16 GB, macOS 26) with Node.js 24.15.0; see `data/entorno.txt`.

Version 1.0.0 (three strategies, n ≤ 200) is archived at https://doi.org/10.5281/zenodo.24483648.

## License

Code: MIT License. Data: CC BY 4.0.
