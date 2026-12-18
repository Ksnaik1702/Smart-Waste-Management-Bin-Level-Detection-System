# Step 1 — Architecture & Core Components

## Objective
Design a complete end-to-end IoT pipeline:
**Sensors → Microcontroller (ESP32) → MQTT / HTTP → Cloud Dashboard → Notification System**

## Why?
- Monitor bin fill levels remotely in real time.
- Minimize collection fuel, labor, and operational costs (25–35% savings).
- Prevent bin overflow, foul odors, and urban hygiene hazards.

## Core Hardware & Software Components

| Layer | Component | Purpose |
| :--- | :--- | :--- |
| **Microcontroller** | **ESP32** (Wi-Fi enabled) | Reads sensors, computes fill %, connects to Wi-Fi, publishes MQTT/HTTP |
| **Primary Sensor** | **HC-SR04** Ultrasonic Sensor | Measures distance (cm) from bin lid to waste surface |
| **Optional Sensor 1** | **MQ-135** Gas Sensor | Detects ammonia/VOCs/foul odor levels inside bin |
| **Optional Sensor 2** | **DHT11 / DHT22** | Monitors temperature & humidity (tracks organic decomposition) |
| **Local Indicator** | **LED / Active Buzzer** (via GPIO/Relay) | Local "Bin Full" visual/audio alert when level > 80% |
| **Connectivity** | **Wi-Fi → MQTT** (Mosquitto / HiveMQ) or **HTTP** | Lightweight pub/sub (`smartbin/{id}/data`) or REST POST |
| **Power Supply** | **5 V USB / Regulated Pack** or **Li-ion 18650 + 5 V Solar** | Continuous or autonomous outdoor power |
| **Cloud / UI** | **Node-RED**, **Blynk**, **ThingSpeak**, or **AWS IoT** | Real-time gauges, trend charts, alerts, and multi-bin city map |

## Data Flow Architecture

```
Bin (Waste Surface)
  └──► HC-SR04 Ultrasonic Sensor (TRIG/ECHO)
         └──► ESP32 (Median Filter + Fill % Calculation)
                ├──► Local Alert: LED / Buzzer if Fill > 80%
                └──► Wi-Fi (MQTT Publish: smartbin/{id}/data)
                       └──► MQTT Broker (Mosquitto / broker.hivemq.com)
                              ├──► Node-RED Dashboard (Gauge, Chart, Switch, Map)
                              ├──► Email / SMS / Staff Mobile App Alert (> 80%)
                              └──► Cloud Analytics (ThingSpeak MATLAB / AWS Lambda)
```

## MQTT Topic Convention (Multi-Bin Ready)
- **Telemetry Topic:** `smartbin/<bin_id>/data` (e.g. `smartbin/node1/data`)
  ```json
  {
    "bin_id": "node1",
    "level": 84.5,
    "distance_cm": 4.6,
    "temp": 29.4,
    "hum": 62.0,
    "gas_ppm": 215,
    "lat": 28.6139,
    "lon": 77.2090
  }
  ```
- **Alert Topic:** `smartbin/<bin_id>/alert` (e.g. `smartbin/node1/alert`)
  - Payload: `"Bin Full!"` or structured JSON alert when `level > 80%`.
