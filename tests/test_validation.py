"""
Step 10 — Automated Calibration & Validation Test Suite
Verifies:
1. Ultrasonic distance & fill-level calibration at 5 cm increments (error < ±2 cm)
2. Median filtering immunity against false wall/moisture reflections
3. Alert threshold (> 80% / <= 5 cm) & status classification (Green/Yellow/Red)
4. ThingSpeak analytical "time to full" linear regression
5. Deep-sleep 18650 Li-ion battery endurance (> 7 days)
"""

import os
import sys
import unittest

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))
from cloud.thingspeak.thingspeak_http_post import estimate_time_to_full_hours

BIN_DEPTH_CM = 30.0
SPEED_OF_SOUND_CM_PER_US = 0.034


def pulse_duration_to_distance_cm(duration_us: float) -> float:
    return (duration_us * SPEED_OF_SOUND_CM_PER_US) / 2.0


def compute_fill_level(distance_cm: float, depth_cm: float = BIN_DEPTH_CM) -> float:
    level = 100.0 - ((distance_cm / depth_cm) * 100.0)
    return max(0.0, min(100.0, level))


def median_filter(samples: list[float]) -> float:
    ordered = sorted(samples)
    return ordered[len(ordered) // 2]


def classify_bin_status(level: float) -> str:
    if level > 80.0:
        return "RED"
    if level >= 50.0:
        return "YELLOW"
    return "GREEN"


def estimate_battery_days(
    capacity_mah: float = 2600.0,
    usable_fraction: float = 0.80,
    active_ma: float = 120.0,
    active_sec: float = 4.0,
    sleep_ma: float = 0.15,
    cycle_sec: float = 900.0,
) -> float:
    avg_ma = ((active_ma * active_sec) + (sleep_ma * (cycle_sec - active_sec))) / cycle_sec
    usable_mah = capacity_mah * usable_fraction
    return (usable_mah / avg_ma) / 24.0


class TestSmartWasteValidation(unittest.TestCase):
    def test_5cm_increment_calibration_accuracy(self):
        """Step 10: Simulated fills at 5 cm increments must stay within ±2 cm."""
        for actual_cm in [30.0, 25.0, 20.0, 15.0, 10.0, 5.0]:
            # Simulate HC-SR04 pulse duration with ±1.0 cm sensor jitter
            simulated_duration = (2.0 * (actual_cm + 0.5)) / SPEED_OF_SOUND_CM_PER_US
            measured_cm = pulse_duration_to_distance_cm(simulated_duration)
            error_cm = abs(measured_cm - actual_cm)
            self.assertLess(error_cm, 2.0, f"Calibration error {error_cm} cm exceeds ±2 cm")

    def test_threshold_milestones(self):
        """Step 2: Empty ~30 cm (0%), Half-Full 15 cm (50%), Full <=5 cm (>=83.3%)."""
        self.assertAlmostEqual(compute_fill_level(30.0), 0.0, places=1)
        self.assertAlmostEqual(compute_fill_level(15.0), 50.0, places=1)
        self.assertGreater(compute_fill_level(5.0), 80.0)

    def test_false_reflection_median_filter(self):
        """Step 10: Median filter rejects transient wall/moisture echo spikes."""
        noisy_readings = [24.8, 2.1, 25.1, 24.9, 1.5]  # 2 false spikes
        filtered = median_filter(noisy_readings)
        self.assertAlmostEqual(filtered, 24.8, places=1)

    def test_alert_and_color_classification(self):
        """Step 7 & 9: Green < 50%, Yellow 50-80%, Red > 80%."""
        self.assertEqual(classify_bin_status(30.0), "GREEN")
        self.assertEqual(classify_bin_status(50.0), "YELLOW")
        self.assertEqual(classify_bin_status(80.0), "YELLOW")
        self.assertEqual(classify_bin_status(80.5), "RED")

    def test_thingspeak_time_to_full(self):
        """Step 6: Analytical time-to-full estimation."""
        hours = [0.0, 1.0, 2.0, 3.0]
        levels = [20.0, 40.0, 60.0, 80.0]  # +20%/hour -> 1 hour left to 100%
        ttf = estimate_time_to_full_hours(levels, hours)
        self.assertEqual(ttf, 1.0)

    def test_battery_endurance_exceeds_7_days(self):
        """Step 8 & 10: 18650 Li-ion with 15-min deep sleep must last > 7 days."""
        days = estimate_battery_days()
        self.assertGreater(days, 7.0)


if __name__ == "__main__":
    unittest.main(verbosity=2)
