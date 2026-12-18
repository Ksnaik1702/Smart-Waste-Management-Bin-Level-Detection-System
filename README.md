# Smart Waste Management & Bin Level Detection System

![Platform](https://img.shields.io/badge/Hardware-ESP32%20%7C%20HC--SR04%20%7C%20DHT11%20%7C%20MQ--135-0ea5e9)
![Protocol](https://img.shields.io/badge/IoT-MQTT%20%7C%20HTTP%20%7C%20Node--RED%20%7C%20Blynk%20%7C%20ThingSpeak-10b981)
![Dashboard](https://img.shields.io/badge/Dashboard-Node.js%20%7C%20Leaflet%20GIS-6366f1)
![Tests](https://img.shields.io/badge/Validation-6%2F6%20Passed-22c55e)
![License](https://img.shields.io/badge/License-MIT-slate)

An end-to-end **IoT Smart Waste Management & Bin Level Detection System** that monitors garbage bin fill levels in real time using ultrasonic sensors, streams telemetry to cloud/local dashboards, triggers automated alerts above **80% capacity**, and computes optimized collection routes for municipal or campus staff.

---

## Why This Matters (Industry & Market Impact)

- **Market Growth:** The global smart waste management market is projected to exceed **USD 6 B by 2030**.
- **Cost Savings:** Dynamic route optimization and predictive pickup reduce collection fuel and labor costs by **25–35%**.
- **Equipment Longevity:** Automated alerts prevent overflow corrosion and reduce sensor damage from debris exposure.
- **Real-World Alignment:** Reflects architectures deployed by **Enevo** (Finland), **Bigbelly** (US), **Ecube Labs** (Korea), and **Indian Smart City / Swachh Bharat Mission** projects.

---

## End-to-End System Architecture

```mermaid
flowchart LR
    S["Bin Lid Sensors<br/>HC-SR04 + DHT11 + MQ-135"] --> E["ESP32 Microcontroller<br/>Median Filter & Fill %"]
    E --> L["Local Alert<br/>LED / Buzzer (>80%)"]
    E -->|Wi-Fi / MQTT / HTTP| B["Broker / Cloud<br/>HiveMQ · ThingSpeak · AWS IoT"]
    B --> D["Live Operations Dashboard<br/>EcoPulse Web UI · Node-RED · Blynk"]
    D --> R["Route Optimization & Alerts<br/>Leaflet Map · Google Maps · GeoJSON · Email/SMS"]
```

---

## Complete 10-Step Implementation Coverage

Every step of the engineering lifecycle is documented, coded, and verifiable:

| Step | Topic | Implementation & Documentation |
| :---: | :--- | :--- |
| **1** | **Architecture & Core Components** | [docs/01_architecture_and_components.md](docs/01_architecture_and_components.md) |
| **2** | **Working Principle & Calibration** | [docs/02_working_principle_and_calibration.md](docs/02_working_principle_and_calibration.md) — Lid-mounted HC-SR04, 30 / 15 / 5 cm thresholds, foam shroud |
| **3** | **Wiring & Circuit Connections** | [docs/03_wiring_and_circuit.md](docs/03_wiring_and_circuit.md) — Safe 5 V → 3.3 V voltage divider on `ECHO` (`GPIO 18`) |
| **4** | **ESP32 Firmware & MQTT** | [firmware/esp32_smartbin_mqtt/esp32_smartbin_mqtt.ino](firmware/esp32_smartbin_mqtt/esp32_smartbin_mqtt.ino) & [firmware/platformio.ini](firmware/platformio.ini) |
| **5** | **Dashboard & Cloud Visualization** | [dashboard/public/index.html](dashboard/public/index.html), [cloud/node-red/flows.json](cloud/node-red/flows.json), [cloud/blynk/blynk_setup_and_sketch.ino](cloud/blynk/blynk_setup_and_sketch.ino) |
| **6** | **Cloud Analytics (ThingSpeak / AWS)** | [cloud/thingspeak/thingspeak_http_post.py](cloud/thingspeak/thingspeak_http_post.py), [cloud/thingspeak/matlab_time_to_full.m](cloud/thingspeak/matlab_time_to_full.m), [cloud/aws_iot/lambda_route_alert.py](cloud/aws_iot/lambda_route_alert.py) |
| **7** | **Automation & Alerts (`> 80%`)** | MQTT `smartbin/{id}/alert`, GPIO 2 LED/buzzer, Node-RED email rule, Web UI alert feed & manual ack |
| **8** | **Enclosure & Power Management** | [docs/08_enclosure_and_power_management.md](docs/08_enclosure_and_power_management.md) & [firmware/esp32_smartbin_deepsleep/esp32_smartbin_deepsleep.ino](firmware/esp32_smartbin_deepsleep/esp32_smartbin_deepsleep.ino) |
| **9** | **City / Campus Network Integration** | Multi-bin `smartbin/{id}/data`, Leaflet street map (Green/Yellow/Red), nearest-neighbor route, GeoJSON & Google Maps export |
| **10** | **Testing & Validation** | [docs/10_testing_and_validation.md](docs/10_testing_and_validation.md), [tests/test_validation.py](tests/test_validation.py), [simulator/bin_simulator.py](simulator/bin_simulator.py) |
| **Q&A** | **Project Facts & Interview Prep** | [docs/project_facts_and_interview_qa.md](docs/project_facts_and_interview_qa.md) |

---

## Live Operations Dashboard (`EcoPulse IoT`)

The repository includes a zero-dependency Node.js operations server ([dashboard/server.js](dashboard/server.js)) and an interactive frontend ([dashboard/public/index.html](dashboard/public/index.html)):

- **Interactive Street Map (Leaflet + OpenStreetMap / Esri Satellite):** Displays all monitored bins (`node1`–`node5`) color-coded by status (**Green `<50%`**, **Yellow `50–80%`**, **pulsing Red `>80%`**) and the **Collection Depot**.
- **Optimized Route & GIS Export:** Computes a nearest-neighbor pickup route for bins `>= 50%`, with one-click **Open in Google Maps** and **Export GIS (`.geojson`)** (`/api/route.geojson`).
- **Telemetry & Analytics:** Radial fill gauges, ultrasonic distance (cm), temperature, humidity, MQ-135 gas ppm, linear-regression **ETA to Full**, and a live fill-level trend chart.
- **Operator Controls:** Built-in **Auto-Sim: ON / OFF** toggle for instant demos, **Acknowledge** alert buttons, and **Mark Emptied** reset buttons.

---

## Hardware Pinout Summary (Step 3)

| Module | Pin | ESP32 GPIO | Protection / Notes |
| :--- | :--- | :--- | :--- |
| **HC-SR04** | `VCC` / `GND` | `5V` / `GND` | Regulated 5 V supply |
| **HC-SR04** | `TRIG` | `GPIO 5` | 3.3 V trigger output |
| **HC-SR04** | `ECHO` | `GPIO 18` | **1 kΩ + 2 kΩ voltage divider (5 V → 3.3 V)** |
| **DHT11** | `DATA` | `GPIO 4` | 3.3 V logic + 10 kΩ pull-up |
| **MQ-135** | `AO` | `GPIO 34` | Analog input (ADC1_CH6) |
| **Alert LED / Buzzer** | `+` | `GPIO 2` | Active HIGH when fill `> 80%` |

---

## Quick Start

### Option A — Run the Live Web Dashboard (No Hardware Required)
```powershell
node dashboard/server.js
```
Open **http://localhost:3000** in your browser. Built-in **Auto-Sim** is enabled by default so bins update live every 3 seconds.

*(Optional)* To stream from the standalone Python multi-bin simulator, toggle **Auto-Sim: OFF** in the dashboard header and run:
```powershell
python simulator/bin_simulator.py
```

### Option B — Run Calibration & Validation Tests (Step 10)
```powershell
python tests/test_validation.py
```
Verifies 5 cm increment calibration (`< ±2 cm` error), threshold milestones, median filter false-echo rejection, Green/Yellow/Red classification, ThingSpeak time-to-full regression, and `> 7 days` 18650 Li-ion battery endurance.

### Option C — Flash ESP32 Hardware (Step 4 & 8)
1. Open [firmware/esp32_smartbin_mqtt/esp32_smartbin_mqtt.ino](firmware/esp32_smartbin_mqtt/esp32_smartbin_mqtt.ino) (or use PlatformIO with [firmware/platformio.ini](firmware/platformio.ini)).
2. Update `WIFI_SSID`, `WIFI_PASS`, and `BIN_ID` (`node1`, `node2`, etc.).
3. Flash to your ESP32 and import [cloud/node-red/flows.json](cloud/node-red/flows.json) into Node-RED if using Node-RED.

---

## Repository Structure

```text
├── README.md
├── LICENSE
├── .gitignore
├── docs/
│   ├── 01_architecture_and_components.md
│   ├── 02_working_principle_and_calibration.md
│   ├── 03_wiring_and_circuit.md
│   ├── 08_enclosure_and_power_management.md
│   ├── 10_testing_and_validation.md
│   └── project_facts_and_interview_qa.md
├── firmware/
│   ├── platformio.ini
│   ├── esp32_smartbin_mqtt/esp32_smartbin_mqtt.ino
│   └── esp32_smartbin_deepsleep/esp32_smartbin_deepsleep.ino
├── cloud/
│   ├── node-red/flows.json
│   ├── blynk/blynk_setup_and_sketch.ino
│   ├── thingspeak/
│   │   ├── thingspeak_http_post.py
│   │   └── matlab_time_to_full.m
│   └── aws_iot/lambda_route_alert.py
├── dashboard/
│   ├── server.js
│   └── public/index.html
├── simulator/
│   └── bin_simulator.py
└── tests/
    └── test_validation.py
```

---

## License
Distributed under the [MIT License](LICENSE).
