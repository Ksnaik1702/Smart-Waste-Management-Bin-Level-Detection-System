"""
Step 6 — ThingSpeak HTTP POST Client & Analytical Time-to-Full Helper
Posts Level %, Temp (°C), and Humidity (%) to ThingSpeak via HTTP POST.
"""

import urllib.request
import urllib.parse
import json
from typing import Sequence, Optional


THINGSPEAK_UPDATE_URL = "https://api.thingspeak.com/update"


def post_to_thingspeak(api_key: str, level: float, temp: float, hum: float) -> int:
    """Send a single telemetry sample to ThingSpeak using HTTP POST."""
    params = urllib.parse.urlencode({
        "api_key": api_key,
        "field1": round(level, 1),
        "field2": round(temp, 1),
        "field3": round(hum, 1),
    }).encode("utf-8")

    req = urllib.request.Request(THINGSPEAK_UPDATE_URL, data=params, method="POST")
    with urllib.request.urlopen(req, timeout=10) as resp:
        body = resp.read().decode("utf-8").strip()
        return int(body) if body.isdigit() else 0


def estimate_time_to_full_hours(
    levels: Sequence[float],
    timestamps_hours: Sequence[float],
    target_level: float = 100.0,
) -> Optional[float]:
    """
    Estimate hours until the bin reaches target_level using ordinary least squares
    linear regression over recent fill-level samples.
    Returns None if fewer than 2 samples or fill rate is <= 0.
    """
    n = len(levels)
    if n < 2 or n != len(timestamps_hours):
        return None

    mean_t = sum(timestamps_hours) / n
    mean_y = sum(levels) / n
    denom = sum((t - mean_t) ** 2 for t in timestamps_hours)
    if denom == 0:
        return None

    slope = sum((t - mean_t) * (y - mean_y) for t, y in zip(timestamps_hours, levels)) / denom
    if slope <= 1e-4:
        return None

    current_level = levels[-1]
    if current_level >= target_level:
        return 0.0
    return round((target_level - current_level) / slope, 2)


if __name__ == "__main__":
    # Example analytical check
    sample_hours = [0.0, 1.0, 2.0, 3.0]
    sample_levels = [20.0, 35.0, 50.0, 65.0]
    ttf = estimate_time_to_full_hours(sample_levels, sample_hours)
    print(json.dumps({"current_level": 65.0, "estimated_hours_to_full": ttf}, indent=2))
