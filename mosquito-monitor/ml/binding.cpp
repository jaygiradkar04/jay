// Exposes the firmware's detector to Python through ctypes.
#include "../firmware/include/detector.h"
using namespace mosq;

extern "C" {
int n_features() { return N_FEATURES; }

// out: one row per frame = [f0, score, features...]. Returns the frame count.
int analyze(const float *pcm, int n, float *out) {
  static Analyzer a;
  int frames = n / FRAME;
  for (int i = 0; i < frames; i++) {
    Features f = a.analyze(pcm + i * FRAME);
    *out++ = f.f0;
    *out++ = score(f);
    for (float v : f.x) *out++ = v;
  }
  return frames;
}

// Full pipeline. out: [frame index, frequency, confidence] per event.
int detect(const float *pcm, int n, float *out, int max_events) {
  static Analyzer a;
  EventFilter ev;
  int count = 0;
  for (int i = 0; i < n / FRAME && count < max_events; i++) {
    Features f = a.analyze(pcm + i * FRAME);
    if (!ev.push(f, score(f))) continue;
    *out++ = i; *out++ = ev.freq; *out++ = ev.confidence;
    count++;
    ev.reset();
  }
  return count;
}

int decimate(const float *in, int n, float *out) {
  Decimator2 d;
  int m = 0;
  for (int i = 0; i < n; i++) if (d.push(in[i], out[m])) m++;
  return m;
}
}
