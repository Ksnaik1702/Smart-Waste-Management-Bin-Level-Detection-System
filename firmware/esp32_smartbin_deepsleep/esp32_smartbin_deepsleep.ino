/*
 * Smart Waste Management & Bin Level Detection System
 * Step 8 — Power-Optimized ESP32 Deep Sleep Firmware (Solar + 18650 Li-ion)
 *
 * Wakes every 15 minutes, reads HC-SR04 + DHT11, publishes MQTT telemetry,
 * sends alert if >80%, and returns to deep sleep (~10-150 uA).
 */

#include <WiFi.h>
#include <PubSubClient.h>
#include "DHT.h"

#define uS_TO_S_FACTOR 1000000ULL
#define TIME_TO_SLEEP  900        // 15 minutes (900 seconds)

#define TRIG_PIN       5
#define ECHO_PIN       18
#define DHT_PIN        4
#define DHT_TYPE       DHT11
#define BIN_DEPTH_CM   30.0f
#define ALERT_THRESH   80.0f

const char* BIN_ID      = "node1";
const char* WIFI_SSID   = "Your_SSID";
const char* WIFI_PASS   = "Your_Password";
const char* MQTT_SERVER = "broker.hivemq.com";

DHT dht(DHT_PIN, DHT_TYPE);
WiFiClient espClient;
PubSubClient client(espClient);

float readDistanceCm() {
  digitalWrite(TRIG_PIN, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG_PIN, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG_PIN, LOW);
  long duration = pulseIn(ECHO_PIN, HIGH, 30000);
  if (duration == 0) return BIN_DEPTH_CM;
  return (duration * 0.034f) / 2.0f;
}

void setup() {
  Serial.begin(115200);
  pinMode(TRIG_PIN, OUTPUT);
  pinMode(ECHO_PIN, INPUT);
  dht.begin();

  // Connect Wi-Fi (10s timeout to preserve battery if AP is down)
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  unsigned long startAttempt = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - startAttempt < 10000) {
    delay(250);
  }

  if (WiFi.status() == WL_CONNECTED) {
    client.setServer(MQTT_SERVER, 1883);
    if (client.connect((String("SmartBinSleep-") + BIN_ID).c_str())) {
      float distance = readDistanceCm();
      float level = 100.0f - ((distance / BIN_DEPTH_CM) * 100.0f);
      if (level < 0.0f) level = 0.0f;
      if (level > 100.0f) level = 100.0f;

      float t = dht.readTemperature();
      float h = dht.readHumidity();
      if (isnan(t)) t = 0.0f;
      if (isnan(h)) h = 0.0f;

      char dataTopic[64], alertTopic[64], payload[200];
      snprintf(dataTopic, sizeof(dataTopic), "smartbin/%s/data", BIN_ID);
      snprintf(alertTopic, sizeof(alertTopic), "smartbin/%s/alert", BIN_ID);
      snprintf(payload, sizeof(payload),
               "{\"bin_id\":\"%s\",\"level\":%.1f,\"temp\":%.1f,\"hum\":%.1f}",
               BIN_ID, level, t, h);

      client.publish(dataTopic, payload);
      if (level > ALERT_THRESH) {
        client.publish(alertTopic, "Bin Full!");
      }
      client.loop();
      delay(200); // Allow TCP packet flush before sleep
      client.disconnect();
    }
  }

  WiFi.disconnect(true);
  WiFi.mode(WIFI_OFF);

  Serial.println("Entering deep sleep for 15 minutes...");
  esp_sleep_enable_timer_wakeup(TIME_TO_SLEEP * uS_TO_S_FACTOR);
  esp_deep_sleep_start();
}

void loop() {
  // Never reached during deep sleep cycle
}
