"""Clip-level evaluation of the full on-device pipeline at different noise levels.

Writes synthetic_results.csv, synthetic_results.png and false_alarms_per_hour.csv
to results/.
"""
import csv

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np

from detector import HERE, Detector
from synth import MOSQUITOES, OTHERS, clip

SNRS = [-15, -10, -5, 0, 5, 10, 20]
CLIPS = 200  # per class at each noise level
HOURS = 0.5  # continuous audio per sound for the false-alarm rate


def main():
    det, rng = Detector(), np.random.default_rng(31415)
    fires = lambda kind, snr: bool(det.detect(clip(rng, kind, snr)))
    out = HERE.parent / "results"
    out.mkdir(exist_ok=True)

    rows, false_by_kind = [], {k: [] for k in OTHERS}
    for snr in SNRS:
        tp = sum(fires(k, snr) for k in np.resize(list(MOSQUITOES), CLIPS))
        fp = 0
        for k in np.resize(OTHERS, CLIPS):
            hit = fires(k, snr)
            fp += hit
            false_by_kind[k].append(hit)
        rows.append({"snr_db": snr, "recall": tp / CLIPS, "false_alarm_rate": fp / CLIPS,
                     "precision": tp / (tp + fp) if tp + fp else float("nan"),
                     "f1": 2 * tp / (tp + fp + CLIPS)})

    with open(out / "synthetic_results.csv", "w", newline="") as f:
        w = csv.DictWriter(f, rows[0])
        w.writeheader()
        w.writerows({k: round(v, 3) for k, v in r.items()} for r in rows)

    print("SYNTHETIC audio, full pipeline, 2-second clips")
    print("  SNR dB  recall  false alarms  precision     F1")
    for r in rows:
        print(f"  {r['snr_db']:6d}  {r['recall']:6.3f}  {r['false_alarm_rate']:12.3f}  {r['precision']:9.3f}  {r['f1']:5.3f}")
    print("  False-alarm rate by sound:", ", ".join(f"{k} {np.mean(v):.3f}" for k, v in false_by_kind.items()))

    # A small per-clip rate can still mean many alarms a night, so measure that too.
    per_hour = {k: sum(len(det.detect(clip(rng, k, 10, seconds=10))) for _ in range(int(HOURS * 360))) / HOURS
                for k in OTHERS}
    with open(out / "false_alarms_per_hour.csv", "w", newline="") as f:
        csv.writer(f).writerows([("sound", "false_alarms_per_hour"), *per_hour.items()])
    print("  False alarms per hour of that sound playing non-stop at 10 dB:",
          ", ".join(f"{k} {v:.0f}" for k, v in per_hour.items()))

    fig, ax = plt.subplots(figsize=(7, 4), dpi=200)
    for key, color, name in (("recall", "#257de0", "Mosquito clips detected"),
                             ("false_alarm_rate", "#f47230", "Other sounds wrongly flagged")):
        y = [100 * r[key] for r in rows]
        ax.plot(SNRS, y, color=color, lw=2, marker="o", ms=7, mec="white", mew=1.5, clip_on=False, zorder=3)
        ax.annotate(name, (SNRS[-1], y[-1]), xytext=(0, 9), textcoords="offset points", ha="right", color="#191919")
    ax.set(xlabel="Signal-to-noise ratio (dB)", ylabel="Share of clips (%)", ylim=(0, 110), yticks=range(0, 101, 25), xticks=SNRS)
    ax.set_title("Detection against background noise (synthetic audio)", loc="left", fontsize=11, pad=12)
    ax.grid(axis="y", color="#e5e5e5", lw=0.8)
    ax.spines[["top", "right", "left"]].set_visible(False)
    ax.tick_params(length=0, colors="#666666")
    fig.tight_layout()
    fig.savefig(out / "synthetic_results.png")


if __name__ == "__main__":
    main()
