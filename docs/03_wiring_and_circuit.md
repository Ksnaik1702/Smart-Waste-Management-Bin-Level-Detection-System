# Step 3 — Wiring & Circuit Connections

## Safety Warning: 5 V → 3.3 V Voltage Divider
The ESP32 GPIO pins are **3.3 V logic** and are **NOT 5 V tolerant**.
The HC-SR04 operates at **5 V** (`VCC`), which means its `ECHO` pin outputs a **5 V** pulse. Connecting `ECHO` directly to ESP32 `GPIO 18` can damage the microcontroller.

Use a simple resistor voltage divider on `ECHO`:
- **R1 = 1 kΩ** (between HC-SR04 `ECHO` and ESP32 `GPIO 18`)
- **R2 = 2 kΩ** (between ESP32 `GPIO 18` and `GND`)

$$V_{\text{out}} = 5\text{ V} \times \frac{2\text{ k}\Omega}{1\text{ k}\Omega + 2\text{ k}\Omega} = 3.33\text{ V (Safe for ESP32)}$$

---

## Complete Pinout Table

| Component | Module Pin | ESP32 Pin | Notes |
| :--- | :--- | :--- | :--- |
| **HC-SR04** (Ultrasonic) | `VCC` | `5V / VIN` | 5 V regulated supply |
| | `GND` | `GND` | Common ground |
| | `TRIG` | `GPIO 5` | 3.3 V trigger output (works with HC-SR04) |
| | `ECHO` | `GPIO 18` | **Via 1 kΩ / 2 kΩ voltage divider (5V → 3.3V)** |
| **MQ-135** (Gas/Odor, Optional) | `VCC` | `5V / VIN` | Heater requires 5 V |
| | `GND` | `GND` | Common ground |
| | `AO` | `GPIO 34` | Analog input (ADC1_CH6, 0–3.3 V) |
| **DHT11 / DHT22** (Optional) | `VCC` | `3.3V` | 3.3 V logic |
| | `GND` | `GND` | Common ground |
| | `DATA` | `GPIO 4` | Add 10 kΩ pull-up resistor to 3.3 V if bare sensor |
| **Local Alert** (Optional) | `LED / Buzzer (+)` | `GPIO 2` (or Relay) | Active high when Fill Level > 80% |
| | `GND (-)` | `GND` | Use 220 Ω current-limiting resistor for LED |

---

## Wiring Schematic (ASCII)

```
                  +---------------------------+
                  |          ESP32            |
   5V Supply ---->| VIN / 5V                  |
   Common GND --->| GND                       |
                  |                           |
  HC-SR04 TRIG <--| GPIO 5                    |
  HC-SR04 ECHO ---[ 1kΩ ]---+---> GPIO 18     |
                            |                 |
                         [ 2kΩ ]              |
                            |                 |
                           GND                |
                  |                           |
  MQ-135 AO ----->| GPIO 34 (ADC)             |
  DHT11 DATA <--->| GPIO 4                    |
  Alert LED/Buzzer| GPIO 2 ---[ 220Ω ]--|>|--GND
                  +---------------------------+
```

## Power Options
- **Bench / Indoor:** USB 5 V or regulated 5 V DC adapter.
- **Outdoor / Autonomous:** 5 V Solar Panel → TP4056 Li-ion Charger → 18650 Battery (3.7 V) → Boost Converter (5 V) or 3.3 V LDO for ESP32. (See [08_enclosure_and_power_management.md](08_enclosure_and_power_management.md)).
