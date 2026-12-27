"""Run the on-device detector on real recordings: python ml/detect_wav.py a.wav b.wav"""
import sys
from math import gcd

import numpy as np
from scipy.io import wavfile
from scipy.signal import resample_poly

from detector import FS, Detector


def load(path):
    rate, x = wavfile.read(path)
    if x.dtype == np.uint8:
        x = (x.astype(np.float32) - 128) / 128
    elif x.dtype.kind == "i":
        x = x.astype(np.float32) / np.iinfo(x.dtype).max
    if x.ndim > 1:
        x = x.mean(axis=1)
    g = gcd(rate, FS)
    return resample_poly(x, FS // g, rate // g).astype(np.float32)


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    det = Detector()
    for path in sys.argv[1:]:
        events = det.detect(load(path))
        print(f"{path}: {len(events)} detection(s)")
        for t, freq, conf in events:
            print(f"  {t:7.2f} s  {freq:4.0f} Hz  confidence {conf:.2f}")
