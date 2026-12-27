// Mosquito wingbeat detector. Portable C++11 with no Arduino dependencies: the
// ESP32 firmware and the Python training/tests both compile this exact file.
#pragma once
#include <algorithm>
#include <cmath>
#include <initializer_list>
#include "model.h"

namespace mosq {

constexpr int SAMPLE_RATE = 8000;
constexpr int FRAME = 1024;            // 128 ms, 7.8 Hz per FFT bin
constexpr int N_FEATURES = MODEL_N_FEATURES;
constexpr float PI_F = 3.14159265358979f;

struct Features {
  float f0;                // strongest tone in the wingbeat band, Hz
  float x[N_FEATURES];     // model inputs
};

// The microphone needs a clock above ~0.5 MHz, so it is sampled at 16 kHz and
// halved here. The low-pass filter stops ultrasound/hiss aliasing into the band.
class Decimator2 {
 public:
  Decimator2() {
    float sum = 0;
    for (int i = 0; i < TAPS; i++) {
      float m = i - (TAPS - 1) / 2.0f, fc = 0.21f;   // cutoff 3.4 kHz at 16 kHz
      float s = m == 0 ? 2 * fc : std::sin(2 * PI_F * fc * m) / (PI_F * m);
      h_[i] = s * (0.54f - 0.46f * std::cos(2 * PI_F * i / (TAPS - 1)));
      sum += h_[i];
    }
    for (float &c : h_) c /= sum;
  }
  // Returns true, and sets out, on every second input sample.
  bool push(float in, float &out) {
    z_[pos_] = in;
    pos_ = (pos_ + 1) % TAPS;
    odd_ = !odd_;
    if (odd_) return false;
    out = 0;
    for (int i = 0, p = pos_; i < TAPS; i++, p = (p + 1) % TAPS) out += h_[i] * z_[p];
    return true;
  }

 private:
  static constexpr int TAPS = 31;
  float h_[TAPS], z_[TAPS] = {};
  int pos_ = 0;
  bool odd_ = false;
};

class Analyzer {
 public:
  Analyzer() {
    for (int i = 0; i < FRAME; i++) win_[i] = 0.5f - 0.5f * std::cos(2 * PI_F * i / FRAME);
    for (int i = 0; i < FRAME / 2; i++) {
      cos_[i] = std::cos(2 * PI_F * i / FRAME);
      sin_[i] = std::sin(2 * PI_F * i / FRAME);
    }
  }

  Features analyze(const float *pcm) {
    float mean = 0;
    for (int i = 0; i < FRAME; i++) mean += pcm[i];
    mean /= FRAME;                                   // MEMS mics have a DC offset
    for (int i = 0; i < FRAME; i++) { re_[i] = (pcm[i] - mean) * win_[i]; im_[i] = 0; }
    fft();
    for (int i = 0; i <= FRAME / 2; i++) pw_[i] = re_[i] * re_[i] + im_[i] * im_[i] + 1e-12f;

    int k = bin(300);
    for (int i = k; i <= bin(1000); i++) if (pw_[i] > pw_[k]) k = i;
    float a = std::log(pw_[k - 1]), b = std::log(pw_[k]), c = std::log(pw_[k + 1]);
    float d = a - 2 * b + c;
    float shift = d < -1e-6f ? std::max(-0.5f, std::min(0.5f, 0.5f * (a - c) / d)) : 0;

    Features f;
    f.f0 = (k + shift) * SAMPLE_RATE / FRAME;

    int lo = bin(200), n = bin(3000) - lo;
    float logsum = 0, sum = 0;
    for (int i = 0; i < n; i++) {
      tmp_[i] = pw_[lo + i];
      logsum += std::log(tmp_[i]);
      sum += tmp_[i];
    }
    std::nth_element(tmp_, tmp_ + n / 2, tmp_ + n);
    float floor = 3 * tmp_[n / 2];                   // same 3-bin width as toneAt()
    float peak = toneAt(f.f0);
    float low = 0;
    for (int i = bin(60); i <= bin(260); i++) low += pw_[i];

    // Capped, so that sheer loudness cannot outvote the other evidence.
    auto snr = [&](float power) { return std::min(30.0f, db(power / floor)); };
    f.x[0] = snr(peak);                              // the tone stands out
    f.x[1] = snr(toneAt(2 * f.f0));                  // wingbeats have harmonics
    f.x[2] = snr(toneAt(3 * f.f0));
    // If the peak is really the 2nd, 3rd or 4th harmonic of a lower sound (flies,
    // bees, speech, hum), there are also tones at these fractions of it.
    float between = 0;
    for (float r : {1 / 4.0f, 1 / 3.0f, 1 / 2.0f, 2 / 3.0f, 3 / 4.0f, 5 / 4.0f, 4 / 3.0f, 3 / 2.0f})
      between = std::max(between, toneAt(r * f.f0));
    f.x[3] = db(between / peak);
    f.x[4] = db(low / peak);
    f.x[5] = std::max(-25.0f, db(std::exp(logsum / n) / (sum / n)));   // spectral flatness
    f.x[6] = std::fabs(f.f0 - 550.0f) / 100.0f;      // distance from typical wingbeat
    return f;
  }

 private:
  static int bin(float hz) { return int(hz * FRAME / SAMPLE_RATE + 0.5f); }
  static float db(float r) { return 10 * std::log10(r + 1e-9f); }
  float toneAt(float hz) const {
    int k = std::max(1, std::min(FRAME / 2 - 1, bin(hz)));
    return pw_[k - 1] + pw_[k] + pw_[k + 1];
  }
  void fft() {
    for (int i = 1, j = 0; i < FRAME; i++) {
      int bit = FRAME >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) { std::swap(re_[i], re_[j]); std::swap(im_[i], im_[j]); }
    }
    for (int len = 2; len <= FRAME; len <<= 1) {
      int half = len / 2, step = FRAME / len;
      for (int i = 0; i < FRAME; i += len)
        for (int j = 0; j < half; j++) {
          float wr = cos_[j * step], wi = -sin_[j * step];
          float &ar = re_[i + j], &ai = im_[i + j], &br = re_[i + j + half], &bi = im_[i + j + half];
          float tr = br * wr - bi * wi, ti = br * wi + bi * wr;
          br = ar - tr; bi = ai - ti; ar += tr; ai += ti;
        }
    }
  }
  float win_[FRAME], cos_[FRAME / 2], sin_[FRAME / 2], re_[FRAME], im_[FRAME];
  float pw_[FRAME / 2 + 1], tmp_[FRAME / 2];
};

// Small neural network trained by ml/train.py: one ReLU layer, sigmoid output.
inline float score(const Features &f) {
  float z = MODEL_B2;
  for (int h = 0; h < MODEL_N_HIDDEN; h++) {
    float a = MODEL_B1[h];
    for (int i = 0; i < N_FEATURES; i++) a += MODEL_W1[h][i] * (f.x[i] - MODEL_MEAN[i]) / MODEL_SCALE[i];
    if (a > 0) z += MODEL_W2[h] * a;
  }
  return 1 / (1 + std::exp(-z));
}

// One frame is weak evidence. Confirm a mosquito only when at least NEED of the
// last WINDOW frames agree and their pitch is similar.
class EventFilter {
 public:
  static constexpr int WINDOW = 6, NEED = 4;
  static constexpr float MAX_SPREAD_HZ = 120;

  bool push(const Features &f, float p) {
    f_[pos_] = p >= MODEL_THRESHOLD ? f.f0 : 0;
    p_[pos_] = p;
    pos_ = (pos_ + 1) % WINDOW;
    int n = 0;
    float lo = 1e9f, hi = 0, fs = 0, ps = 0;
    for (int i = 0; i < WINDOW; i++) {
      if (f_[i] <= 0) continue;
      n++; lo = std::min(lo, f_[i]); hi = std::max(hi, f_[i]); fs += f_[i]; ps += p_[i];
    }
    if (n < NEED || hi - lo > MAX_SPREAD_HZ) return false;
    freq = fs / n;
    confidence = ps / n;
    return true;
  }
  void reset() { for (float &v : f_) v = 0; pos_ = 0; }
  float freq = 0, confidence = 0;

 private:
  float f_[WINDOW] = {}, p_[WINDOW] = {};
  int pos_ = 0;
};

}  // namespace mosq
