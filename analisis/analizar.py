"""Análisis del experimento v3 (CodeScape3D): estrategias A, B, C, BD y CD.
Uso: python3 analisis/analizar.py resultados/
Genera tablas y un resumen en resultados/analisis/.
"""
import sys, os
import numpy as np, pandas as pd
from scipy import stats

R = sys.argv[1] if len(sys.argv) > 1 else "resultados"
OUT = os.path.join(R, "analisis"); os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(20261130)
PRESUPUESTO_US = 1e6 / 60  # 16 667 us por cuadro a 60 Hz
CLAVE = ["algoritmo", "n", "patron"]


def boot_ci(x, f=np.median, B=10000):
    x = np.asarray(x, float)
    if len(x) < 2:
        return (np.nan, np.nan)
    idx = rng.integers(0, len(x), size=(B, len(x)))
    return tuple(np.percentile(f(x[idx], axis=1), [2.5, 97.5]))


def wilcoxon_log(r):
    d = np.log(np.asarray(r, float))
    if len(d) < 5 or not np.any(d != 0):
        return np.nan
    return stats.wilcoxon(d).pvalue


# ---------------- Espacio serializado (JSON) ----------------
e = pd.read_csv(os.path.join(R, "estructura.csv"))
for s in ["B", "C", "BD", "CD"]:
    e[f"frac_{s}"] = e[f"bytes_{s}"] / e.bytes_A          # fracción de A
e["BD_sobre_B"] = e.bytes_BD / e.bytes_B
e["bytes_estado_B"] = e.bytes_B / e.estados
e["bytes_estado_BD"] = e.bytes_BD / e.estados
agg = {"estados": ("estados", "median"), "historiales": ("estados", "size"),
       "bytes_A": ("bytes_A", "median")}
for s in ["B", "C", "BD", "CD"]:
    agg[f"frac_{s}_med"] = (f"frac_{s}", "median")
    agg[f"frac_{s}_min"] = (f"frac_{s}", "min")
    agg[f"frac_{s}_max"] = (f"frac_{s}", "max")
agg["BD_sobre_B_med"] = ("BD_sobre_B", "median")
esp = e.groupby(CLAVE).agg(**agg).reset_index()
esp.to_csv(os.path.join(OUT, "espacio.csv"), index=False)

# Crecimiento por estado: B depende de n (lista de ordenados), BD no
reg_lines = []
for s in ["B", "BD"]:
    g = e.groupby("n")[f"bytes_estado_{s}"].median()
    lr = stats.linregress(np.log10(g.index), np.log10(g.values))
    reg_lines.append(f"bytes por estado {s}: pendiente log-log frente a n = {lr.slope:.3f} (r = {lr.rvalue:.3f}); "
                     + ", ".join(f"n={k}: {v:.0f}" for k, v in g.items()))

# ---------------- Barrido de k ----------------
k = pd.read_csv(os.path.join(R, "barrido-k.csv"))
for s in ["C", "CD"]:
    base = "B" if s == "C" else "BD"
    k[f"sobrecosto_{s}"] = (k[f"bytes_{s}"] - k[f"bytes_{base}"]) / k[f"bytes_{base}"] * 100
    k[f"frac_{s}"] = k[f"bytes_{s}"] / k.bytes_A
k["k_raiz"] = np.ceil(np.sqrt(k.estados)).astype(int)
k.to_csv(os.path.join(OUT, "barrido_k.csv"), index=False)

# ---------------- Tiempo de recuperación ----------------
t = pd.read_csv(os.path.join(R, "tiempo-crudo.csv"))
POS = ["algoritmo", "n", "patron", "posicion"]
# mediana de los 3 bloques por proceso
pp = t.groupby(POS + ["modalidad", "proceso", "estados", "indice"]).tiempo_us.median().reset_index()
wide = pp.pivot_table(index=POS + ["proceso", "estados", "indice"], columns="modalidad",
                      values="tiempo_us").reset_index()
MODS = ["A_directa", "A_copia_manual", "B_reconstruida", "C_hibrida", "BD_deltas", "CD_hibrida_deltas"]
PARES = [("BD_deltas", "B_reconstruida", "BD_B"), ("CD_hibrida_deltas", "C_hibrida", "CD_C"),
         ("C_hibrida", "B_reconstruida", "C_B"), ("CD_hibrida_deltas", "BD_deltas", "CD_BD"),
         ("B_reconstruida", "A_copia_manual", "B_A"), ("C_hibrida", "A_copia_manual", "C_A"),
         ("BD_deltas", "A_copia_manual", "BD_A"), ("CD_hibrida_deltas", "A_copia_manual", "CD_A")]
rows = []
for key, g in wide.groupby(POS):
    r = dict(zip(POS, key)); r["estados"] = int(g.estados.iloc[0]); r["procesos"] = len(g)
    for m in MODS:
        if m in g and g[m].notna().all():
            r[m] = g[m].median(); r[m + "_min"] = g[m].min(); r[m + "_max"] = g[m].max()
    for a, b, lab in PARES:
        if a in g and b in g and g[a].notna().all() and g[b].notna().all():
            ratio = (g[a] / g[b]).values
            r[f"razon_{lab}"] = np.median(ratio)
            r[f"razon_{lab}_ic_inf"], r[f"razon_{lab}_ic_sup"] = boot_ci(ratio)
            r[f"p_{lab}"] = wilcoxon_log(ratio)
    rows.append(r)
tm = pd.DataFrame(rows)
LABS = [lab for _, _, lab in PARES if f"p_{lab}" in tm]
for lab in LABS:
    ok = tm[f"p_{lab}"].notna()
    tm.loc[ok, f"q_{lab}"] = stats.false_discovery_control(tm.loc[ok, f"p_{lab}"], method="bh")
tm.to_csv(os.path.join(OUT, "tiempo.csv"), index=False)

# Presupuesto de cuadro: mediciones crudas por encima de 16,7 ms
t["excede"] = t.tiempo_us > PRESUPUESTO_US
pres = t.groupby(["modalidad", "n", "posicion"]).agg(
    mediciones=("excede", "size"), exceden=("excede", "sum"), max_us=("tiempo_us", "max")).reset_index()
pres.to_csv(os.path.join(OUT, "presupuesto.csv"), index=False)
cfg = tm[tm.posicion == "final"]
cfg_exc = {m: int((cfg[m] > PRESUPUESTO_US).sum()) for m in MODS if m in cfg}

# Regresión: tiempo de reproducción completa frente a eventos
ev = e[e.repeticion == 0][CLAVE + ["eventos_B", "eventos_BD"]]
fin = cfg.merge(ev, on=CLAVE)
reg_t = []
for m, evc in [("B_reconstruida", "eventos_B"), ("BD_deltas", "eventos_BD")]:
    lr = stats.linregress(np.log10(fin[evc]), np.log10(fin[m]))
    lin = stats.linregress(fin[evc], fin[m])
    reg_t.append(f"{m}: log10(t) = {lr.intercept:.4f} + {lr.slope:.4f} log10(eventos), r = {lr.rvalue:.4f}; "
                 f"lineal {lin.slope*1000:.3f} ns/evento, r = {lin.rvalue:.4f}; casos = {len(fin)}")

# ---------------- Memoria retenida (heapUsed) ----------------
m = pd.read_csv(os.path.join(R, "memoria-cruda.csv"))
mw = m.pivot_table(index=CLAVE + ["proceso"], columns="estrategia", values="bytes_por_historial").reset_index()
med_json = e.groupby(CLAVE)[["bytes_A", "bytes_B", "bytes_BD"]].median().reset_index()
mr = []
for key, g in mw.groupby(CLAVE):
    r = dict(zip(CLAVE, key)); r["procesos"] = len(g)
    for s in ["A", "B", "C", "BD", "CD"]:
        if s in g and g[s].notna().any():
            r[s] = g[s].median(); r[s + "_min"] = g[s].min(); r[s + "_max"] = g[s].max()
    mr.append(r)
mem = pd.DataFrame(mr).merge(med_json, on=CLAVE)
mem["A_estimado"] = False
# A no se mide con n > 500: se estima con el cociente heap/JSON de A en n = 500 (mismo algoritmo y patrón)
coc = mem[mem.n == 500].assign(c=lambda d: d.A / d.bytes_A)[["algoritmo", "patron", "c"]]
mem = mem.merge(coc, on=["algoritmo", "patron"], how="left")
falta = mem.A.isna()
mem.loc[falta, "A"] = mem.loc[falta, "bytes_A"] * mem.loc[falta, "c"]
mem.loc[falta, "A_estimado"] = True
for s in ["B", "C", "BD", "CD"]:
    mem[f"frac_{s}"] = mem[s] / mem.A
mem["BD_sobre_B"] = mem.BD / mem.B
mem.drop(columns="c").to_csv(os.path.join(OUT, "memoria.csv"), index=False)

# ---------------- Resumen ----------------
L = []
L.append(f"Historiales verificados: {len(e)}; estados totales: {int(e.estados.sum()):,}")
L.append(f"Mediciones de tiempo: {len(t):,}; de memoria: {len(m):,}")
L.append("\n[Espacio JSON] mediana (mín–máx) de la fracción de A, por n:")
for n, g in e.groupby("n"):
    L.append(f"  n={n}: " + "; ".join(f"{s} {g[f'frac_{s}'].median():.3f} ({g[f'frac_{s}'].min():.3f}–{g[f'frac_{s}'].max():.3f})"
                                     for s in ["B", "C", "BD", "CD"]) + f"; BD/B {g.BD_sobre_B.median():.3f}")
L += reg_lines
L.append("\n[Memoria heap] mediana de la fracción de A (A estimada en n=1000):")
for n, g in mem.groupby("n"):
    L.append(f"  n={n}: " + "; ".join(f"{s} {g[f'frac_{s}'].median():.3f}" for s in ["B", "C", "BD", "CD"])
             + f"; BD/B {g.BD_sobre_B.median():.3f}; B máx {g.B.max()/1e9:.3f} GB; BD máx {g.BD.max()/1e9:.3f} GB")
L.append("\n[Tiempo, posición final] mediana de la razón y configuraciones con q(BH) < 0,05:")
for lab in LABS:
    d = cfg[cfg[f"razon_{lab}"].notna()]
    L.append(f"  {lab}: mediana {d[f'razon_{lab}'].median():.3f} (rango {d[f'razon_{lab}'].min():.3f}–{d[f'razon_{lab}'].max():.3f}); "
             f"<1 en {(d[f'razon_{lab}'] < 1).sum()}/{len(d)}; q<0,05 en {(d[f'q_{lab}'] < 0.05).sum()}/{len(d)}")
L += reg_t
L.append(f"\n[Presupuesto 16,7 ms] configuraciones (posición final, mediana) que lo superan: {cfg_exc}")
L.append("  mediciones crudas que lo superan, por modalidad: " +
         str(t.groupby("modalidad").excede.sum().to_dict()))
L.append("  peor medición final por modalidad (ms): " +
         str((t[t.posicion == 'final'].groupby('modalidad').tiempo_us.max() / 1000).round(2).to_dict()))
L.append("\n[Barrido k] sobrecosto (%) de puntos de control con k = ceil(sqrt(S)) frente al registro base:")
for (a, n), g in k.groupby(["algoritmo", "n"]):
    kr = g.k_raiz.iloc[0]; gi = g.iloc[(g.k - kr).abs().argsort()[:1]]
    L.append(f"  {a} n={n}: k≈{int(gi.k.iloc[0])} (raíz {kr}); C +{gi.sobrecosto_C.iloc[0]:.1f} %; CD +{gi.sobrecosto_CD.iloc[0]:.1f} %")
txt = "\n".join(L)
open(os.path.join(OUT, "resumen.txt"), "w").write(txt)
print(txt)
