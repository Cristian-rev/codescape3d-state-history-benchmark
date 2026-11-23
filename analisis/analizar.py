"""Análisis del experimento ampliado (CodeScape3D).
Uso: python3 analisis/analizar.py resultados/
Genera resumenes en resultados/analisis/.
"""
import sys, os
import numpy as np, pandas as pd
from scipy import stats

R = sys.argv[1] if len(sys.argv) > 1 else "resultados"
OUT = os.path.join(R, "analisis"); os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(20261123)

def boot_ci(x, f=np.median, B=10000):
    x = np.asarray(x)
    if len(x) < 2: return (np.nan, np.nan)
    idx = rng.integers(0, len(x), size=(B, len(x)))
    v = f(x[idx], axis=1)
    return tuple(np.percentile(v, [2.5, 97.5]))

def holm(p):
    p = np.asarray(p, float); m = len(p); o = np.argsort(p); adj = np.empty(m)
    run = 0
    for r, i in enumerate(o):
        run = max(run, min(1, (m - r) * p[i])); adj[i] = run
    return adj

# ---------- Espacio ----------
e = pd.read_csv(os.path.join(R, "estructura.csv"))
e["red_B"] = (e.bytes_A - e.bytes_B) / e.bytes_A * 100
e["red_C"] = (e.bytes_A - e.bytes_C) / e.bytes_A * 100
esp = e.groupby(["algoritmo", "n", "patron"]).agg(
    estados=("estados", "median"), red_B_med=("red_B", "median"), red_B_min=("red_B", "min"),
    red_B_max=("red_B", "max"), red_C_med=("red_C", "median"), historiales=("red_B", "size")).reset_index()
esp.to_csv(os.path.join(OUT, "espacio.csv"), index=False)

# ---------- Tiempo ----------
t = pd.read_csv(os.path.join(R, "tiempo-crudo.csv"))
pp = t.groupby(["algoritmo", "n", "patron", "posicion", "modalidad", "proceso", "estados", "indice"]).tiempo_us.median().reset_index()
wide = pp.pivot_table(index=["algoritmo", "n", "patron", "posicion", "proceso", "estados", "indice"],
                      columns="modalidad", values="tiempo_us").reset_index()
rows = []
for key, g in wide.groupby(["algoritmo", "n", "patron", "posicion"]):
    r = dict(zip(["algoritmo", "n", "patron", "posicion"], key))
    r["estados"] = int(g.estados.iloc[0]); r["procesos"] = len(g)
    mods = [c for c in ["A_directa", "A_copia", "A_copia_manual", "B_reconstruida", "C_hibrida"] if c in g]
    for m in mods:
        r[m] = g[m].median(); r[m + "_min"] = g[m].min(); r[m + "_max"] = g[m].max()
    pares = [("B_reconstruida", "A_copia", "B"), ("C_hibrida", "A_copia", "C")]
    if "A_copia_manual" in g:
        pares += [("B_reconstruida", "A_copia_manual", "B_man"), ("C_hibrida", "A_copia_manual", "C_man")]
    for m, base, lab in pares:
        ratio = (g[m] / g[base]).values
        r[f"razon_{lab}"] = np.median(ratio)
        lo, hi = boot_ci(ratio); r[f"razon_{lab}_ic_inf"], r[f"razon_{lab}_ic_sup"] = lo, hi
        d = np.log(ratio)
        r[f"p_{lab}"] = stats.wilcoxon(d).pvalue if len(d) >= 5 and np.any(d != 0) else np.nan
    rcb = (g["C_hibrida"] / g["B_reconstruida"]).values
    r["razon_C_B"] = np.median(rcb)
    rows.append(r)
tm = pd.DataFrame(rows)
LABS = [l for l in ["B", "C", "B_man", "C_man"] if f"p_{l}" in tm]
for lab in LABS:
    ok = tm[f"p_{lab}"].notna()
    tm.loc[ok, f"q_{lab}"] = stats.false_discovery_control(tm.loc[ok, f"p_{lab}"], method="bh")
tm.to_csv(os.path.join(OUT, "tiempo.csv"), index=False)

# Relación tiempo de B (posición final) con eventos reproducidos
ev = e[e.repeticion == 0][["algoritmo", "n", "patron", "eventos_B"]]
fin = tm[tm.posicion == "final"].merge(ev, on=["algoritmo", "n", "patron"])
lr = stats.linregress(np.log10(fin.eventos_B), np.log10(fin.B_reconstruida))
lin = stats.linregress(fin.eventos_B, fin.B_reconstruida)
with open(os.path.join(OUT, "regresion.txt"), "w") as f:
    f.write(f"log10(t_B) = {lr.intercept:.4f} + {lr.slope:.4f} log10(eventos); r = {lr.rvalue:.4f}; n = {len(fin)}\n")
    f.write(f"t_B (us) = {lin.intercept:.4f} + {lin.slope*1000:.4f} ns/evento; r = {lin.rvalue:.4f}\n")

# ---------- Memoria ----------
m = pd.read_csv(os.path.join(R, "memoria-cruda.csv"))
mw = m.pivot_table(index=["algoritmo", "n", "patron", "proceso"], columns="estrategia", values="bytes_por_historial").reset_index()
mr = []
for key, g in mw.groupby(["algoritmo", "n", "patron"]):
    r = dict(zip(["algoritmo", "n", "patron"], key))
    for s in "ABC": r[s] = g[s].median()
    r["red_B"] = (r["A"] - r["B"]) / r["A"] * 100; r["red_C"] = (r["A"] - r["C"]) / r["A"] * 100
    mr.append(r)
pd.DataFrame(mr).to_csv(os.path.join(OUT, "memoria.csv"), index=False)

# ---------- Resumen ----------
with open(os.path.join(OUT, "resumen.txt"), "w") as f:
    f.write(f"Historiales verificados: {len(e)}; estados: {int(e.estados.sum())}\n")
    for lab in LABS:
        f.write(f"razon_{lab} < 1: {(tm[f'razon_{lab}'] < 1).sum()} de {len(tm)}; q(BH) < 0,05: {(tm[f'q_{lab}'] < 0.05).sum()}\n")
    f.write(open(os.path.join(OUT, "regresion.txt")).read())
print(open(os.path.join(OUT, "resumen.txt")).read())
