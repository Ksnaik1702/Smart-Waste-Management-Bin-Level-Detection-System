# Step 10 — Testing & Validation

## Objective
Verify sensor accuracy, false-trigger immunity, alert timing, and battery endurance before field deployment.

## 1. Ultrasonic Calibration Test (5 cm Increments)
Place a flat cardboard/waste target inside a 30 cm test bin at known heights and compare against the ESP32 serial/MQTT output.

| Actual Distance (cm) | Expected Fill (%) | Acceptable Measured Range (±2 cm) | Status |
| :--- | :--- | :--- | :--- |
| `30.0 cm` (Empty) | `0.0%` | `28.0 – 32.0 cm` | Pass if \|err\| < 2 cm |
| `25.0 cm` | `16.7%` | `23.0 – 27.0 cm` | Pass if \|err\| < 2 cm |
| `20.0 cm` | `33.3%` | `18.0 – 22.0 cm` | Pass if \|err\| < 2 cm |
| `15.0 cm` (Half-Full) | `50.0%` | `13.0 – 17.0 cm` | Pass if \|err\| < 2 cm |
| `10.0 cm` | `66.7%` | `8.0 – 12.0 cm` | Pass if \|err\| < 2 cm |
| `5.0 cm` (Full) | `83.3%` | `3.0 – 7.0 cm` | Pass if \|err\| < 2 cm + **Alert** |

## 2. False-Trigger & Reflection Checks
- **Wall Reflections:** Verify foam shroud around HC-SR04 eliminates readings < 10 cm when bin is empty.
- **Transient Debris:** Firmware takes 5 ultrasonic readings and computes the **median** to reject single-sample outliers (e.g., trash falling past the beam).
- **Moisture / Condensation:** Test with damp cloth inside bin; ensure acrylic/foam barrier prevents false 0 cm readings.

## 3. Alert Timing & End-to-End Pipeline
- Confirm MQTT message on `smartbin/node1/alert` arrives within **< 5 seconds** of fill level crossing **80%** (`distance <= 6 cm`).
- Confirm Node-RED / Dashboard gauge turns **Red**, email/webhook rule fires, and local LED/buzzer activates.

## 4. Battery Endurance Validation
- Measure active & sleep currents using a USB/inline power meter.
- Verify projected runtime exceeds **7 days** on a single 18650 Li-ion charge (see [tests/test_validation.py](../tests/test_validation.py) for automated power-budget verification).

## Automated Test Suite
Run the included Python validation suite to verify calibration math, median filtering, alert thresholds, ThingSpeak time-to-full analytics, and battery endurance:

```powershell
python tests/test_validation.py
```
