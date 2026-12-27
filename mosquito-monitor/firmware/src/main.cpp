// Mosquito monitor + fan trap for ESP32 DevKit. Wiring is in ../README.md.
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>
#include <Arduino.h>
#include <HTTPClient.h>
#include <WiFi.h>
#include <Wire.h>
#include <driver/i2s.h>
#include "config.h"
#include "detector.h"

constexpr int PIN_I2S_SCK = 26, PIN_I2S_WS = 25, PIN_I2S_SD = 33;
constexpr int PIN_FAN = 27, PIN_LED = 2;
constexpr int MIC_RATE = 2 * mosq::SAMPLE_RATE;
constexpr uint32_t FAN_RUN_MS = 5UL * 60 * 1000;
constexpr uint32_t FAN_SETTLE_MS = 3000;   // let the blades stop before listening again

struct Event { float freq, confidence; };

static Adafruit_SSD1306 oled(128, 64, &Wire, -1);
static bool oledOk = false;
static mosq::Decimator2 decimator;
static mosq::Analyzer analyzer;            // large buffers: keep off the stack
static mosq::EventFilter events;
static float frame[mosq::FRAME];
static int frameLen = 0;
static uint32_t total = 0;
static float lastFreq = 0;
static QueueHandle_t uploads;

enum class State { Listening, FanOn, Settling };
static State state = State::Listening;
static uint32_t stateSince = 0;

static void enter(State s) {
  state = s;
  stateSince = millis();
  digitalWrite(PIN_FAN, s == State::FanOn);
  digitalWrite(PIN_LED, s == State::FanOn);
  if (s == State::Listening) {             // drop audio recorded over the fan
    i2s_zero_dma_buffer(I2S_NUM_0);
    frameLen = 0;
    events.reset();
  }
}

static void show(const char *status) {
  if (!oledOk) return;
  oled.clearDisplay();
  oled.setTextColor(SSD1306_WHITE);
  oled.setTextSize(1);
  oled.setCursor(0, 0);
  oled.print(status);
  oled.setCursor(98, 0);
  oled.print(WiFi.status() == WL_CONNECTED ? "WiFi" : "----");
  oled.setTextSize(3);
  oled.setCursor(0, 18);
  oled.print(total);
  oled.setTextSize(1);
  oled.setCursor(0, 52);
  if (total) oled.printf("last: %.0f Hz", lastFreq);
  else oled.print("no detections yet");
  oled.display();
}

// Runs on core 0 so a slow network never makes the detector miss audio.
static void uploadTask(void *) {
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);    // reconnects by itself
  Event e;
  for (;;) {
    xQueueReceive(uploads, &e, portMAX_DELAY);
    char body[128];
    snprintf(body, sizeof body, "{\"device\":\"%s\",\"freq_hz\":%.1f,\"confidence\":%.3f}",
             DEVICE_NAME, e.freq, e.confidence);
    bool sent = false;
    for (int attempt = 0; attempt < 5 && !sent; attempt++) {
      if (WiFi.status() == WL_CONNECTED) {
        HTTPClient http;
        http.setTimeout(4000);
        http.begin(SERVER_URL);
        http.addHeader("Content-Type", "application/json");
        http.addHeader("X-Device-Token", DEVICE_TOKEN);
        int code = http.POST(body);
        http.end();
        sent = code == 201;
        if (!sent) Serial.printf("upload failed: %d\n", code);
      }
      if (!sent) vTaskDelay(pdMS_TO_TICKS(5000));
    }
    if (!sent) Serial.println("upload dropped after 5 attempts");
  }
}

static void startMic() {
  i2s_config_t cfg = {};
  cfg.mode = i2s_mode_t(I2S_MODE_MASTER | I2S_MODE_RX);
  cfg.sample_rate = MIC_RATE;
  cfg.bits_per_sample = I2S_BITS_PER_SAMPLE_32BIT;
  cfg.channel_format = I2S_CHANNEL_FMT_ONLY_LEFT;   // INMP441 L/R pin tied to GND
  cfg.communication_format = I2S_COMM_FORMAT_STAND_I2S;
  cfg.dma_buf_count = 8;
  cfg.dma_buf_len = 512;                            // ~256 ms of slack
  i2s_pin_config_t pins = {};
  pins.mck_io_num = I2S_PIN_NO_CHANGE;
  pins.bck_io_num = PIN_I2S_SCK;
  pins.ws_io_num = PIN_I2S_WS;
  pins.data_out_num = I2S_PIN_NO_CHANGE;
  pins.data_in_num = PIN_I2S_SD;
  ESP_ERROR_CHECK(i2s_driver_install(I2S_NUM_0, &cfg, 0, nullptr));
  ESP_ERROR_CHECK(i2s_set_pin(I2S_NUM_0, &pins));
}

void setup() {
  pinMode(PIN_FAN, OUTPUT);
  digitalWrite(PIN_FAN, LOW);
  pinMode(PIN_LED, OUTPUT);
  Serial.begin(115200);
  oledOk = oled.begin(SSD1306_SWITCHCAPVCC, 0x3C);
  if (!oledOk) Serial.println("OLED not found at 0x3C, continuing without it");
  startMic();
  if (strlen(WIFI_SSID) > 0) {
    uploads = xQueueCreate(16, sizeof(Event));
    xTaskCreatePinnedToCore(uploadTask, "upload", 8192, nullptr, 1, nullptr, 0);
  }
  enter(State::Listening);
  show("Listening");
}

static void onFrame() {
  mosq::Features f = analyzer.analyze(frame);
  float p = mosq::score(f);
  if (p >= MODEL_THRESHOLD) Serial.printf("frame: %.0f Hz  p=%.2f\n", f.f0, p);
  if (!events.push(f, p)) return;

  total++;
  lastFreq = events.freq;
  Serial.printf("MOSQUITO %.0f Hz  confidence %.2f\n", events.freq, events.confidence);
  Event e = {events.freq, events.confidence};
  if (uploads) xQueueSend(uploads, &e, 0);
  enter(State::FanOn);
  show("Fan running");
}

void loop() {
  static int32_t raw[256];
  size_t bytes = 0;
  i2s_read(I2S_NUM_0, raw, sizeof raw, &bytes, portMAX_DELAY);

  uint32_t elapsed = millis() - stateSince;
  if (state == State::FanOn && elapsed >= FAN_RUN_MS) enter(State::Settling);
  else if (state == State::Settling && elapsed >= FAN_SETTLE_MS) {
    enter(State::Listening);
    show("Listening");
    return;
  }
  if (state != State::Listening) return;            // the mic only hears the fan now

  for (size_t i = 0; i < bytes / sizeof raw[0]; i++) {
    float s;
    if (!decimator.push(raw[i] / 2147483648.0f, s)) continue;
    frame[frameLen++] = s;
    if (frameLen < mosq::FRAME) continue;
    frameLen = 0;
    onFrame();
    if (state != State::Listening) return;
  }
}
