# CodeScape3D state-history benchmark

Code and data for the article *Bounded-latency state histories for algorithm visualizers: full snapshots, operation logs and hybrid checkpointing* (C. C. Revueltas Correa, Universidad de Córdoba, submitted to *Journal of Computer Languages*).

The benchmark compares three ways of storing the step history of a sorting-algorithm visualizer:

- **A** – full snapshots (one complete state per step);
- **B** – operation log (initial array, `swap`/`write` mutations and `frame` markers), replayed from the start;
- **C** – hybrid log with array checkpoints every k = ⌈√S⌉ frames.

Conditions: 5 algorithms (bubble, selection, insertion, merge sort, Quicksort), n = 10, 30, 100, 200, and reversed, random and nearly sorted inputs with fixed seeds.

## Contents

| Path | Description |
|---|---|
| `src/algorithms/` | Sorting module and recorder from the original CodeScape3D application, plus the hybrid recorder (`hybridRecorder.js`) |
| `lib/common.mjs` | Shared input generation and history construction |
| `scripts/estructura.mjs` | Equivalence check and serialized size (incl. checkpoint-interval sweep) |
| `scripts/memoria.mjs` | Retained heap (`--expose-gc`) |
| `scripts/tiempo.mjs` | Retrieval time (5 modes, 3 positions) |
| `scripts/ejecutar-todo.mjs` | Runs the whole benchmark (`--rapido` for a short test) |
| `analisis/analizar.py` | Statistics: medians, bootstrap CIs, Wilcoxon, Benjamini–Hochberg, regressions |
| `data/` | Raw measurements and analysis outputs used in the article |
| `LEEME.md` | Step-by-step run instructions (Spanish) |

## Running

Requires Node.js 24 (no dependencies) and Python 3 with pandas, numpy and scipy.

```bash
node scripts/ejecutar-todo.mjs --rapido   # short test (~2 min)
node scripts/ejecutar-todo.mjs            # full run (~2 h)
python3 analisis/analizar.py <results-folder>
```

The published measurements were taken on a 2019 MacBook Pro (Intel Core i7-9750H, 16 GB, macOS 26.6.2) with Node.js 24.15.0; see `data/entorno.txt` and `data/entorno-tiempo.txt`.

## License

Code: MIT License. Data: CC BY 4.0.
