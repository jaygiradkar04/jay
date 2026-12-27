"""Python access to the firmware's C++ detector. Needs g++ (or set CXX)."""
import ctypes
import os
import subprocess
import tempfile
from pathlib import Path

import numpy as np

HERE = Path(__file__).parent
FS, FRAME = 8000, 1024
_FLOATS = np.ctypeslib.ndpointer(np.float32, flags="C_CONTIGUOUS")


class Detector:
    def __init__(self):
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as d:
            lib = Path(d) / "detector.so"
            subprocess.run([os.environ.get("CXX", "g++"), "-std=c++11", "-O2", "-Wall", "-shared", "-fPIC",
                            str(HERE / "binding.cpp"), "-o", str(lib)], check=True)
            self.lib = ctypes.CDLL(str(lib))
        self.lib.analyze.argtypes = [_FLOATS, ctypes.c_int, _FLOATS]
        self.lib.detect.argtypes = [_FLOATS, ctypes.c_int, _FLOATS, ctypes.c_int]
        self.lib.decimate.argtypes = [_FLOATS, ctypes.c_int, _FLOATS]
        self.n_features = self.lib.n_features()

    def analyze(self, pcm):
        """Per-frame (f0, score, feature matrix)."""
        pcm = np.ascontiguousarray(pcm, np.float32)
        out = np.zeros((len(pcm) // FRAME, 2 + self.n_features), np.float32)
        self.lib.analyze(pcm, len(pcm), out)
        return out[:, 0], out[:, 1], out[:, 2:]

    def detect(self, pcm):
        """Confirmed events as (seconds, frequency in Hz, confidence)."""
        pcm = np.ascontiguousarray(pcm, np.float32)
        out = np.zeros((max(1, len(pcm) // FRAME), 3), np.float32)
        n = self.lib.detect(pcm, len(pcm), out, len(out))
        return [((i + 1) * FRAME / FS, f, c) for i, f, c in out[:n].tolist()]

    def decimate(self, pcm):
        pcm = np.ascontiguousarray(pcm, np.float32)
        out = np.zeros(len(pcm) // 2 + 1, np.float32)
        return out[:self.lib.decimate(pcm, len(pcm), out)]
