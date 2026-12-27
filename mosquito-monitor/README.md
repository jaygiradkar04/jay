# Mosquito monitor and smart fan trap

An ESP32 listens for the whine of a mosquito's wings, runs a small fan trap when it
hears one, and logs each detection to a web dashboard.

```
INMP441 mic ─► 16 kHz audio ─► 8 kHz ─► FFT, 7 features ─► tiny neural net ─► 4 of 6 frames agree?
                                                                                   │ yes
                                      OLED count ◄── fan on for 5 min ◄────────────┤
                                      dashboard  ◄── Wi-Fi (time, pitch, confidence)┘
```

Audio is processed on the device and never stored or sent.

**Status:** the software is tested and the firmware compiles, but it has not yet run on
a physical board, and the model has only seen synthetic audio. See
[Limitations](#limitations).

## Parts

| Part | Notes |
|---|---|
| ESP32 DevKit V1 (ESP32-WROOM-32) | 30- or 38-pin |
| INMP441 I2S microphone module | 3.3 V only |
| SSD1306 OLED, 128×64, I2C | optional |
| 5 V DC fan, 80 mm, under 300 mA | with fine mesh to hold the insects it pulls in |
| IRLZ44N MOSFET | must be a *logic-level* type; a plain IRFZ44N won't switch fully at 3.3 V |
| 1N5819 diode | absorbs the fan motor's voltage spike |
| 100 Ω and 10 kΩ resistors, 470 µF capacitor (10 V or more) | |
| 5 V, 2 A supply, breadboard, jumper wires | |

## Wiring

| From | To |
|---|---|
| Mic VDD / GND | ESP32 3V3 / GND |
| Mic L/R | GND (selects the left channel) |
| Mic SCK / WS / SD | GPIO 26 / GPIO 25 / GPIO 33 |
| OLED VCC / GND | 3V3 / GND |
| OLED SDA / SCL | GPIO 21 / GPIO 22 |
| GPIO 27 | 100 Ω resistor, then MOSFET gate |
| MOSFET gate | 10 kΩ resistor to GND (keeps the fan off while the ESP32 starts) |
| MOSFET source | GND |
| MOSFET drain | Fan − |
| Fan + | 5 V supply + |
| Diode | across the fan, stripe (cathode) to Fan + |
| Capacitor | across the 5 V supply, stripe to GND |
| 5 V supply + / − | ESP32 VIN / GND |

- All grounds must be connected together.
- Unplug the 5 V supply before connecting USB to the ESP32.
- Never power the fan from the 3V3 pin.
- Mount the mic away from the fan's airflow.

## Run it

**1. Dashboard with simulated data (no hardware):**

```
python server/server.py --demo        # then open http://127.0.0.1:8080
```

**2. Model and tests** (needs Python 3.11+ and `g++`; on Windows use WSL):

```
pip install -r requirements.txt
python ml/train.py                    # retrains and rewrites firmware/include/model.h
python ml/evaluate.py                 # writes results/
python ml/detect_wav.py recording.wav # try a real recording
python -m pytest tests
```

**3. Device** (needs [PlatformIO](https://platformio.org)):

```
cd firmware
cp include/config.example.h include/config.h    # add Wi-Fi, server address and token
pio run -t upload && pio device monitor
```

Play a 480 Hz mosquito recording near the mic; matching frames appear in the monitor.
A plain test tone should be ignored, because wingbeats have harmonics and tones don't.

**4. Real dashboard**, on a computer on the same Wi-Fi:

```
MONITOR_TOKEN=your-token python server/server.py --host 0.0.0.0
```

## Results (synthetic audio only)

| Signal-to-noise | Mosquito clips detected | Other sounds wrongly flagged |
|---|---|---|
| −15 dB | 0% | 0% |
| −10 dB | 51.5% | 0% |
| −5 dB | 98% | 0% |
| 0 dB | 100% | 0% |
| 5 dB | 100% | 0% |
| 10 dB | 99% | 0% |
| 20 dB | 99% | 0% |

200 clips of 2 seconds per class at each level.

![Detection rate against noise level](results/synthetic_results.png)

With each sound playing non-stop for half an hour, false alarms were 0 per hour for
flies, bees, speech, beeps and noise, and 10 per hour for mains hum.

**What the per-clip numbers hid.** An early version flagged only about 1% of other
sounds per clip, yet gave over 200 false alarms per hour of continuous fly noise: a
fly's third harmonic falls inside the mosquito band. Two changes fixed it. The detector
now looks for tones *between* the expected harmonics, and a 12-unit neural network
replaced logistic regression, which could not combine the evidence well enough.

## Limitations

- **Synthetic training data.** These results show that the pipeline works. They do not
  show accuracy on real mosquitoes. Real recordings (for example the HumBugDB dataset)
  are needed for training and testing before making any accuracy claim.
- **Range is unmeasured.** Mosquitoes are quiet, so expect the mic to hear them only
  from close by. Measuring this distance would make a good experiment.
- **It counts events, not mosquitoes.** One insect can be logged many times, and nothing
  is counted while the fan is running, because the mic would only hear the fan.
- **Trap effectiveness is unmeasured.**
- **Home network only.** Anyone on the network can view the dashboard, and the token
  travels unencrypted. Don't expose the server to the internet.

## Files

| Path | What it is |
|---|---|
| `firmware/include/detector.h` | The detector. The ESP32 and Python both compile this file |
| `firmware/src/main.cpp` | Mic, fan, display and Wi-Fi |
| `ml/` | Synthetic audio, training, evaluation, WAV testing |
| `server/` | Server and dashboard |
| `tests/` | Automated tests |
