# Step 8 — Enclosure & Power Management

## Objective
Design a weatherproof, rugged, and energy-efficient IoT sensor node for reliable outdoor deployment with minimal maintenance.

## Mechanical & Weatherproof Enclosure
- **IP65 Waterproof Plastic Box:** Mount inside the bin lid using stainless steel bolts/brackets or industrial VHB tape.
- **Cable Glands:** Use PG7/PG9 waterproof cable glands if external solar leads enter the enclosure.
- **Sensor Protection:**
  - Drill two precision holes in the bottom of the IP65 box for the HC-SR04 transducer barrels.
  - Fit an **acrylic protective shield** with acoustic-transparent spacing or waterproof ultrasonic transducer (e.g., JSN-SR04T for heavy rain/washdown environments).
  - Surround transducers with **closed-cell foam** to prevent moisture ingress and block side-wall echoes.

## Solar + Battery Power Architecture

```
[5V Solar Panel (1W–2W)]
         │
         ▼
[TP4056 Li-ion Charger (with DW01A Protection)]
         │
         ▼
[18650 Li-ion Battery (3.7V, 2600–3000 mAh)]
         ├──► [3.3V LDO Regulator] ──► ESP32 + DHT11
         └──► [5V Boost (MT3608, GPIO-gated)] ──► HC-SR04 (+ optional MQ-135)
```

> **Tip:** Gating the 5 V boost converter with a MOSFET controlled by an ESP32 GPIO ensures the HC-SR04 draws **0 µA** during deep sleep!

## Deep Sleep Power Budget (15-Minute Wake Cycle)
- **ESP32 Deep Sleep Current:** ~10–150 µA (depending on board regulator)
- **Active Measurement + Wi-Fi + MQTT Burst:** ~120 mA for ~4 seconds every 15 minutes (900 seconds)
- **Average Current:**

$$I_{\text{avg}} = \frac{(120\text{ mA} \times 4\text{ s}) + (0.15\text{ mA} \times 896\text{ s})}{900\text{ s}} \approx 0.68\text{ mA}$$

- **Battery Endurance (2600 mAh 18650, 80% usable = 2080 mAh) without solar:**

$$\text{Runtime} = \frac{2080\text{ mAh}}{0.68\text{ mA}} \approx 3058\text{ hours} \approx \mathbf{127\text{ days}}$$

Even with frequent 5-minute wake cycles or higher board quiescent current (e.g., 5 mA on devkit), a 2600 mAh cell comfortably exceeds the **> 7 days** validation requirement, and a 1 W 5 V solar panel makes it indefinite outdoors.

See [../firmware/esp32_smartbin_deepsleep/esp32_smartbin_deepsleep.ino](../firmware/esp32_smartbin_deepsleep/esp32_smartbin_deepsleep.ino) for the deep-sleep implementation.
