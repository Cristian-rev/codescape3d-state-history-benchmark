"""Figuras del experimento v3 (en inglés, para el manuscrito).
Uso: python3 analisis/figuras.py resultados/ carpeta_salida/
"""
import sys, os
import numpy as np, pandas as pd, matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from PIL import Image

R = sys.argv[1] if len(sys.argv) > 1 else "resultados"
OUT = sys.argv[2] if len(sys.argv) > 2 else os.path.join(R, "figuras")
os.makedirs(OUT, exist_ok=True); A = os.path.join(R, "analisis")
plt.rcParams.update({"font.family": "DejaVu Sans", "font.size": 9, "axes.spines.top": False,
                     "axes.spines.right": False, "axes.edgecolor": "#52514e",
                     "xtick.color": "#52514e", "ytick.color": "#52514e"})
ALG = ["burbuja", "seleccion", "insercion", "mezcla", "rapido"]
LAB = {"burbuja": "Bubble", "seleccion": "Selection", "insercion": "Insertion", "mezcla": "Merge sort", "rapido": "Quicksort"}
PAL = ["#2a78d6", "#eb6834", "#1a9e77", "#8e5bd0", "#c9a227"]
# estrategia -> (etiqueta, color, estilo)
EST = {"A": ("A, snapshots", "#52514e", "-o"), "B": ("B, naive log", "#eb6834", "-^"),
       "C": ("C, B + checkpoints", "#eb6834", "--v"), "BD": ("BD, delta log", "#2a78d6", "-s"),
       "CD": ("CD, BD + checkpoints", "#2a78d6", "--D")}
N = [10, 30, 100, 200, 500, 1000]


def save(fig, name):
    p = os.path.join(OUT, name + ".png")
    fig.savefig(p, dpi=300, bbox_inches="tight", facecolor="white")
    Image.open(p).convert("RGB").save(os.path.join(OUT, name + ".tif"), dpi=(300, 300), compression="tiff_lzw")
    plt.close(fig)


def grid(ax):
    ax.yaxis.grid(True, color="#e4e3df", lw=.6); ax.set_axisbelow(True)


def xn(ax):
    ax.set_xscale("log"); ax.set_xticks(N, [str(x) for x in N]); ax.minorticks_off(); ax.set_xlabel("Array size n")


e = pd.read_csv(os.path.join(R, "estructura.csv")); mem = pd.read_csv(os.path.join(A, "memoria.csv"))
tm = pd.read_csv(os.path.join(A, "tiempo.csv")); k = pd.read_csv(os.path.join(A, "barrido_k.csv"))
for s in ["B", "C", "BD", "CD"]:
    e[f"frac_{s}"] = e[f"bytes_{s}"] / e.bytes_A

# ---- Fig. 3: espacio relativo a A (JSON y heap)
fig, axs = plt.subplots(1, 2, figsize=(7.4, 3.1), sharey=True)
for ax, (d, title) in zip(axs, [(e, "(a) Serialized JSON size"), (mem, "(b) Retained heap (heapUsed)")]):
    for s in ["B", "C", "BD", "CD"]:
        g = d.groupby("n")[f"frac_{s}"]; med = g.median()
        lab, c, st = EST[s]
        ax.plot(med.index, med.values * 100, st, color=c, lw=1.8, ms=4, label=lab, mfc="white" if "--" in st else c)
        if s in ("B", "BD"):
            ax.fill_between(med.index, g.min() * 100, g.max() * 100, color=c, alpha=.12, lw=0)
    xn(ax); ax.set_title(title, fontsize=9, loc="left"); grid(ax); ax.set_ylim(0, 105)
axs[0].set_ylabel("Size relative to A (%)"); axs[0].legend(frameon=False, fontsize=7.5, loc="upper right")
axs[1].text(1000, 34, "A estimated\nat n = 1000", fontsize=6.5, color="#52514e", ha="right")
save(fig, "fig3_space")

# ---- Fig. 4: bytes por estado
fig, ax = plt.subplots(figsize=(6.0, 3.0))
for s in ["B", "BD"]:
    g = (e[f"bytes_{s}"] / e.estados).groupby(e.n); med = g.median()
    lab, c, st = EST[s]
    ax.plot(med.index, med.values, st, color=c, lw=1.8, ms=4, label=lab)
    ax.fill_between(med.index, g.min(), g.max(), color=c, alpha=.12, lw=0)
    ax.annotate(f"{med.values[-1]:.0f}", (1000, med.values[-1]), xytext=(5, 0), textcoords="offset points", fontsize=7.5, va="center")
xn(ax); ax.set_yscale("log"); ax.set_ylabel("Serialized bytes per state (log scale)"); grid(ax)
ax.legend(frameon=False, fontsize=7.5, loc="upper left")
save(fig, "fig4_bytes_per_state")

# ---- Fig. 5: tiempo de recuperación del estado final frente a n
fin = tm[tm.posicion == "final"]
MOD = [("A_copia_manual", "A, manual copy", "#52514e", "-o"), ("B_reconstruida", EST["B"][0], "#eb6834", "-^"),
       ("BD_deltas", EST["BD"][0], "#2a78d6", "-s"), ("C_hibrida", EST["C"][0], "#eb6834", "--v"),
       ("CD_hibrida_deltas", EST["CD"][0], "#2a78d6", "--D")]
fig, ax = plt.subplots(figsize=(6.6, 3.5))
for mcol, lab, c, st in MOD:
    g = fin.groupby("n")[mcol]; med = g.median().dropna()
    ax.plot(med.index, med.values, st, color=c, lw=1.8, ms=4, label=lab, mfc="white" if "--" in st else c)
    ax.fill_between(med.index, g.min().dropna(), g.max().dropna(), color=c, alpha=.12, lw=0)
ax.axhline(1e6 / 60, color="#c0392b", lw=1, ls=":")
ax.text(10, 1e6 / 60 * 1.25, "16.7 ms frame budget (60 Hz)", fontsize=7, color="#c0392b")
xn(ax); ax.set_yscale("log"); ax.set_ylabel("Time to retrieve final state (µs, log scale)"); grid(ax)
ax.legend(frameon=False, fontsize=7, loc="upper left", bbox_to_anchor=(0, .92))
save(fig, "fig5_time_n")

# ---- Fig. 6: tiempo frente a eventos reproducidos
ev = e[e.repeticion == 0][["algoritmo", "n", "patron", "eventos_B", "eventos_BD"]]
ff = fin.merge(ev, on=["algoritmo", "n", "patron"])
fig, ax = plt.subplots(figsize=(6.6, 3.5))
for mcol, evc, lab, c, mk in [("B_reconstruida", "eventos_B", EST["B"][0], "#eb6834", "^"),
                             ("BD_deltas", "eventos_BD", EST["BD"][0], "#2a78d6", "s")]:
    ax.scatter(ff[evc], ff[mcol], s=16, color=c, marker=mk, label=lab, edgecolor="white", lw=.4, zorder=3)
    lr = np.polyfit(np.log10(ff[evc]), np.log10(ff[mcol]), 1)
    x = np.logspace(np.log10(ff[evc].min()), np.log10(ff[evc].max()), 50)
    ax.plot(x, 10 ** lr[1] * x ** lr[0], color=c, lw=1, ls="--")
for mcol, lab, c, mk in [("C_hibrida", EST["C"][0], "#eb6834", "v"), ("CD_hibrida_deltas", EST["CD"][0], "#2a78d6", "D")]:
    evc = "eventos_B" if mcol == "C_hibrida" else "eventos_BD"
    ax.scatter(ff[evc], ff[mcol], s=14, marker=mk, facecolor="none", edgecolor=c, lw=.8, label=lab, zorder=3)
ax.axhline(1e6 / 60, color="#c0392b", lw=1, ls=":")
ax.set_xscale("log"); ax.set_yscale("log"); grid(ax)
ax.set_xlabel("Events in the log (count, log scale)"); ax.set_ylabel("Time to retrieve final state (µs)")
ax.legend(frameon=False, fontsize=7, loc="upper left")
save(fig, "fig6_events")

# ---- Fig. 7: barrido de k (n = 1000, entrada inversa)
fig, axs = plt.subplots(1, 2, figsize=(7.4, 3.0), sharey=True)
for ax, s, title in [(axs[0], "C", "(a) C: naive log + checkpoints"), (axs[1], "CD", "(b) CD: delta log + checkpoints")]:
    d0 = k[k.n == 1000]
    for a, c in zip(ALG, PAL):
        d = d0[d0.algoritmo == a]
        ax.plot(d.k, d[f"sobrecosto_{s}"], "-o", color=c, lw=1.6, ms=3.5, label=LAB[a])
        kr = d.k_raiz.iloc[0]
        ax.axvline(kr, color=c, lw=.6, ls=":")
    ax.set_xscale("log", base=2); ks = sorted(d0.k.unique()); ax.set_xticks(ks, [str(x) for x in ks]); ax.minorticks_off()
    ax.set_yscale("log"); ax.set_xlabel("Checkpoint interval k (frames)"); ax.set_title(title, fontsize=9, loc="left"); grid(ax)
axs[0].set_ylabel("Space overhead over base log (%, log)")
axs[1].legend(frameon=False, fontsize=7, loc="upper right"); axs[0].text(8.5, 0.12, "dotted: k = ⌈√S⌉", fontsize=6.5, color="#52514e")
save(fig, "fig7_ksweep")
print("ok", OUT)
