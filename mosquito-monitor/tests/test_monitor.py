import json
import sys
import threading
import urllib.error
import urllib.request
from pathlib import Path

import numpy as np
import pytest

ROOT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT / "ml"), str(ROOT / "server")]
from detector import FS, Detector  # noqa: E402
from server import Store, make_server  # noqa: E402
from synth import MOSQUITOES, OTHERS, clip  # noqa: E402


@pytest.fixture(scope="module")
def det():
    return Detector()


def tone(freq, seconds=1.0, fs=FS):
    return np.sin(2 * np.pi * freq * np.arange(int(seconds * fs)) / fs).astype(np.float32)


@pytest.mark.parametrize("freq", [333.0, 480.5, 612.3, 900.0])
def test_frequency_estimate(det, freq):
    f0 = det.analyze(0.1 * tone(freq))[0]
    assert np.allclose(f0, freq, atol=1.0)


def test_decimator_keeps_wingbeats_and_blocks_aliases(det):
    rms = lambda f: np.std(det.decimate(tone(f, fs=2 * FS))[100:])
    assert rms(500) == pytest.approx(np.sqrt(0.5), rel=0.02)
    assert rms(7400) < 0.01  # would otherwise appear at 600 Hz


def rate(det, kinds, snr, n=60):
    rng = np.random.default_rng(1234)
    return np.mean([bool(det.detect(clip(rng, k, snr))) for k in np.resize(kinds, n)])


def test_finds_clear_mosquitoes(det):
    assert rate(det, list(MOSQUITOES), 10) >= 0.9


@pytest.mark.parametrize("kind", OTHERS)
def test_ignores_other_sounds(det, kind):
    assert rate(det, [kind], 10) <= 0.1


def test_continuous_fly_buzz_rarely_triggers(det):
    # Regression: the 3rd harmonic of a fly sits in the mosquito band.
    rng = np.random.default_rng(77)
    events = sum(len(det.detect(clip(rng, "fly", 10, seconds=10))) for _ in range(90))
    assert events <= 5  # 15 minutes


def test_silence_and_dc_offset_do_not_trigger(det):
    assert det.detect(np.zeros(FS * 2, np.float32)) == []
    assert det.detect(np.full(FS * 2, 0.3, np.float32)) == []


@pytest.fixture
def server(tmp_path):
    srv = make_server("127.0.0.1", 0, Store(str(tmp_path / "t.db")), "secret")
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    yield f"http://127.0.0.1:{srv.server_port}"
    srv.shutdown()
    srv.server_close()


def post(base, body, token="secret"):
    data = body if isinstance(body, bytes) else json.dumps(body).encode()
    req = urllib.request.Request(base + "/api/events", data, {"X-Device-Token": token})
    try:
        return urllib.request.urlopen(req).status
    except urllib.error.HTTPError as e:
        return e.code


GOOD = {"device": "bedroom", "freq_hz": 480.5, "confidence": 0.9}


def test_event_round_trip(server):
    assert post(server, GOOD) == 201
    events = json.load(urllib.request.urlopen(server + "/api/events?days=1"))["events"]
    assert len(events) == 1 and events[0].items() >= GOOD.items()


@pytest.mark.parametrize("body", [
    b"not json", b"\xff\xfe", b"[]", b"x" * 2000, {**GOOD, "device": ""}, {**GOOD, "freq_hz": "480"},
    {**GOOD, "confidence": 2}, {**GOOD, "confidence": True}, b'{"device":"a","freq_hz":NaN,"confidence":0.5}'])
def test_rejects_bad_events(server, body):
    assert post(server, body) == 400


def test_rejects_wrong_token(server):
    assert post(server, GOOD, token="nope") == 401
