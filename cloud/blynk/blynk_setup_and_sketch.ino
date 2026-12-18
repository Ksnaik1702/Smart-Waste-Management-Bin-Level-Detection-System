/*
 * Step 5 (Option B) — Blynk Cloud Dashboard Integration
 *
 * Virtual Pins:
 *   V1 -> Gauge (Bin Fill Level %)
 *   V2 -> Graph / Value Display (Temperature °C)
 *   V3 -> Graph / Value Display (Humidity %)
 *   V4 -> LED Widget (Alert: 255 when level > 80%, else 0)
 */

#define BLYNK_TEMPLATE_ID   "TMPLxxxxxx"
#define BLYNK_TEMPLATE_NAME "Smart Waste Bin"
#define BLYNK_AUTH_TOKEN    "Your_Blynk_Auth_Token"

#include <WiFi.h>
#include <BlynkSimpleEsp32.h>
#include "DHT.h"

#define TRIG_PIN     5
#define ECHO_PIN     18
#define DHT_PIN      4
#define DHT_TYPE     DHT11
#define BIN_DEPTH_CM 30.0f

const char* ssid = "Your_SSID";
const char* pass = "Your_Password";

DHT dht(DHT_PIN, DHT_TYPE);
BlynkTimer timer;

void sendSensorData() {
  digitalWrite(TRIG_PIN, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG_PIN, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG_PIN, LOW);

  long duration = pulseIn(ECHO_PIN, HIGH, 30000);
  float distance = (duration == 0) ? BIN_DEPTH_CM : (duration * 0.034f) / 2.0f;
  float level = constrain(100.0f - (distance / BIN_DEPTH_CM * 100.0f), 0.0f, 100.0f);

  float t = dht.readTemperature();
  float h = dht.readHumidity();

  Blynk.virtualWrite(V1, level);
  if (!isnan(t)) Blynk.virtualWrite(V2, t);
  if (!isnan(h)) Blynk.virtualWrite(V3, h);
  Blynk.virtualWrite(V4, (level > 80.0f) ? 255 : 0);

  if (level > 80.0f) {
    Blynk.logEvent("bin_full", String("Bin 1 is ") + String(level, 1) + "% full!");
  }
}

void setup() {
  Serial.begin(115200);
  pinMode(TRIG_PIN, OUTPUT);
  pinMode(ECHO_PIN, INPUT);
  dht.begin();

  Blynk.begin(BLYNK_AUTH_TOKEN, ssid, pass);
  timer.setInterval(5000L, sendSensorData);
}

void loop() {
  Blynk.run();
  timer.run();
}
