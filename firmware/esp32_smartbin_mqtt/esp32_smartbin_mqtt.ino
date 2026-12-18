/*
 * Smart Waste Management & Bin Level Detection System
 * Step 4 & Step 7 — ESP32 Data Acquisition, Local Alert & MQTT Publishing
 *
 * Wiring (Step 3):
 *   HC-SR04 TRIG  -> GPIO 5
 *   HC-SR04 ECHO  -> GPIO 18 (via 1kΩ / 2kΩ voltage divider: 5V -> 3.3V)
 *   DHT11 DATA    -> GPIO 4
 *   MQ-135 AO     -> GPIO 34 (optional gas/odor sensor)
 *   Alert LED/Buz -> GPIO 2  (optional local "Bin Full" indicator)
 */

#include <WiFi.h>
#include <PubSubClient.h>
#include <HTTPClient.h>
#include "DHT.h"

// ---------------- Configuration ----------------
#define TRIG_PIN       5
#define ECHO_PIN       18
#define DHT_PIN        4
#define DHT_TYPE       DHT11
#define MQ135_PIN      34
#define ALERT_PIN      2

#define BIN_DEPTH_CM   30.0f   // Empty bin depth in cm (Step 2)
#define ALERT_THRESH   80.0f   // Trigger alert above 80% fill (Step 7)
#define PUBLISH_MS     5000    // Publish interval: 5 seconds (Step 4)

const char* BIN_ID      = "node1";
const char* WIFI_SSID   = "Your_SSID";
const char* WIFI_PASS   = "Your_Password";
const char* MQTT_SERVER = "broker.hivemq.com";
const int   MQTT_PORT   = 1883;

// Bin coordinates for City/Campus Map (Step 9)
const float BIN_LAT = 28.6139f;
const float BIN_LON = 77.2090f;

// Optional ThingSpeak HTTP POST (Step 6) - set true & add key to enable
#define ENABLE_THINGSPEAK false
const char* THINGSPEAK_API_KEY = "YOUR_THINGSPEAK_WRITE_API_KEY";

// ---------------- Globals ----------------
DHT dht(DHT_PIN, DHT_TYPE);
WiFiClient espClient;
PubSubClient client(espClient);

char dataTopic[64];
char alertTopic[64];

// Measure single ultrasonic distance in cm
float readUltrasonicOnce() {
  digitalWrite(TRIG_PIN, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG_PIN, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG_PIN, LOW);

  long duration = pulseIn(ECHO_PIN, HIGH, 30000); // 30 ms timeout (~5 m)
  if (duration == 0) {
    return BIN_DEPTH_CM; // Fallback if no echo
  }
  return (duration * 0.034f) / 2.0f;
}

// Median of 5 readings to filter false echoes & falling debris (Step 10)
float readFilteredDistanceCm() {
  const int N = 5;
  float samples[N];
  for (int i = 0; i < N; i++) {
    samples[i] = readUltrasonicOnce();
    delay(30);
  }
  // Insertion sort
  for (int i = 1; i < N; i++) {
    float key = samples[i];
    int j = i - 1;
    while (j >= 0 && samples[j] > key) {
      samples[j + 1] = samples[j];
      j--;
    }
    samples[j + 1] = key;
  }
  return samples[N / 2];
}

float computeFillLevel(float distanceCm) {
  float level = 100.0f - ((distanceCm / BIN_DEPTH_CM) * 100.0f);
  if (level < 0.0f) level = 0.0f;
  if (level > 100.0f) level = 100.0f;
  return level;
}

void connectWiFi() {
  if (WiFi.status() == WL_CONNECTED) return;
  Serial.print("Connecting to Wi-Fi");
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println("\nWi-Fi connected. IP: " + WiFi.localIP().toString());
}

void reconnectMQTT() {
  while (!client.connected()) {
    String clientId = String("SmartBin-") + BIN_ID;
    Serial.print("Connecting to MQTT broker...");
    if (client.connect(clientId.c_str())) {
      Serial.println("connected.");
    } else {
      Serial.print("failed (rc=");
      Serial.print(client.state());
      Serial.println("), retrying in 2s...");
      delay(2000);
    }
  }
}

void sendToThingSpeak(float level, float temp, float hum) {
  if (!ENABLE_THINGSPEAK) return;
  HTTPClient http;
  String url = String("http://api.thingspeak.com/update?api_key=") + THINGSPEAK_API_KEY +
               "&field1=" + String(level, 1) +
               "&field2=" + String(temp, 1) +
               "&field3=" + String(hum, 1);
  http.begin(url);
  int httpCode = http.GET();
  http.end();
  Serial.printf("ThingSpeak HTTP code: %d\n", httpCode);
}

void setup() {
  Serial.begin(115200);
  pinMode(TRIG_PIN, OUTPUT);
  pinMode(ECHO_PIN, INPUT);
  pinMode(ALERT_PIN, OUTPUT);
  digitalWrite(ALERT_PIN, LOW);

  snprintf(dataTopic, sizeof(dataTopic), "smartbin/%s/data", BIN_ID);
  snprintf(alertTopic, sizeof(alertTopic), "smartbin/%s/alert", BIN_ID);

  connectWiFi();
  client.setServer(MQTT_SERVER, MQTT_PORT);
  dht.begin();
}

void loop() {
  connectWiFi();
  if (!client.connected()) {
    reconnectMQTT();
  }
  client.loop();

  float distance = readFilteredDistanceCm();
  float level = computeFillLevel(distance);

  float t = dht.readTemperature();
  float h = dht.readHumidity();
  if (isnan(t)) t = 0.0f;
  if (isnan(h)) h = 0.0f;

  int gasRaw = analogRead(MQ135_PIN);

  char payload[256];
  snprintf(
    payload,
    sizeof(payload),
    "{\"bin_id\":\"%s\",\"level\":%.1f,\"distance_cm\":%.1f,\"temp\":%.1f,\"hum\":%.1f,\"gas_raw\":%d,\"lat\":%.4f,\"lon\":%.4f}",
    BIN_ID, level, distance, t, h, gasRaw, BIN_LAT, BIN_LON
  );

  client.publish(dataTopic, payload);
  Serial.println(payload);

  if (level > ALERT_THRESH) {
    digitalWrite(ALERT_PIN, HIGH);
    client.publish(alertTopic, "Bin Full!");
    Serial.println("ALERT: Bin Full! (>80%)");
  } else {
    digitalWrite(ALERT_PIN, LOW);
  }

  sendToThingSpeak(level, t, h);
  delay(PUBLISH_MS);
}
