"""Synthetic audio for developing the pipeline before real recordings exist.

Wingbeat ranges are approximate textbook values. Results on this audio show that
the code works; they say nothing about accuracy on real mosquitoes.
"""
import numpy as np

FS = 8000
MOSQUITOES = {"aedes_f": (400, 600), "culex_f": (330, 500), "anopheles_f": (350, 520), "male": (600, 850)}
OTHERS = ["fly", "bee", "hum", "speech", "beep", "noise"]


def _tone(rng, f0, n, harmonics, wobble):
    """Harmonic tone whose pitch drifts by about `wobble` (a fraction of f0)."""
    t = np.arange(n) / FS
    drift = sum(np.sin(2 * np.pi * r * t + p) for r, p in zip(rng.uniform(0.3, 6, 3), rng.uniform(0, 6.28, 3))) / 3
    phase = 2 * np.pi * np.cumsum(f0 * (1 + wobble * drift)) / FS
    out = np.zeros(n)
    for k, a in enumerate(harmonics, 1):
        if k * f0 < FS / 2 * 0.95:
            out += a * np.sin(k * phase + rng.uniform(0, 6.28))
    return out


def _noise(rng, n):
    """Noise with a random tilt, between white and pink-to-brown."""
    spec = np.fft.rfft(rng.standard_normal(n))
    f = np.maximum(np.fft.rfftfreq(n, 1 / FS), 20)
    return np.fft.irfft(spec * f ** -rng.uniform(0, 0.9), n)


def _envelope(rng, n):
    """Loudness change as an insect flies past."""
    t = np.linspace(0, 1, n)
    return 0.35 + 0.65 * np.exp(-((t - rng.uniform(0.2, 0.8)) / rng.uniform(0.25, 0.8)) ** 2)


def _source(rng, kind, n):
    rolloff = lambda k, lo, hi: rng.uniform(lo, hi) ** np.arange(k) * rng.uniform(0.7, 1.3, k)
    if kind in MOSQUITOES:
        return _tone(rng, rng.uniform(*MOSQUITOES[kind]), n, rolloff(6, 0.35, 0.7), rng.uniform(0.005, 0.04)) * _envelope(rng, n)
    if kind == "fly":
        return _tone(rng, rng.uniform(150, 230), n, rolloff(10, 0.5, 0.85), 0.03) * _envelope(rng, n)
    if kind == "bee":
        return _tone(rng, rng.uniform(200, 260), n, rolloff(10, 0.5, 0.85), 0.03) * _envelope(rng, n)
    if kind == "hum":
        return _tone(rng, rng.choice([50, 60]) * rng.choice([1, 2]), n, rolloff(16, 0.6, 0.95), 0.0005)
    if kind == "speech":
        syllables = np.clip(np.sin(2 * np.pi * rng.uniform(2, 5) * np.arange(n) / FS + rng.uniform(0, 6)), 0, 1)
        formant = np.exp(-((np.arange(1, 17) * 150 - rng.uniform(400, 900)) / 500) ** 2) + 0.15
        return _tone(rng, rng.uniform(90, 250), n, formant, 0.12) * syllables
    if kind == "beep":  # appliance or phone: a steady, nearly pure tone
        return _tone(rng, rng.uniform(300, 1000), n, [1, rng.uniform(0, 0.05)], 0)
    return np.zeros(n)


def clip(rng, kind, snr_db, seconds=2.048):
    """One clip, float32 in [-1, 1]. SNR is measured over the full 0-4 kHz band."""
    n = int(seconds * FS)
    src, noise = _source(rng, kind, n), _noise(rng, n)
    noise /= np.std(noise)
    if kind != "noise":
        src *= 10 ** (snr_db / 20) / np.std(src)
    x = src + noise
    return (x / np.max(np.abs(x)) * rng.uniform(0.01, 0.9)).astype(np.float32)


def dataset(seed, per_kind, snr=(-5, 20)):
    """List of (audio, is_mosquito, kind, snr), balanced between the two classes."""
    rng = np.random.default_rng(seed)
    rows = []
    for kinds, label in ((list(MOSQUITOES), 1), (OTHERS, 0)):
        for i in range(per_kind * len(OTHERS)):
            kind = kinds[i % len(kinds)]
            s = rng.uniform(*snr)
            rows.append((clip(rng, kind, s), label, kind, s))
    return rows
