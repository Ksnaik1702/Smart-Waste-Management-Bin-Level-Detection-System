"""
Multi-Bin IoT Simulator (Steps 4, 9 & 10)
Simulates 5 ESP32 + HC-SR04 + DHT11 + MQ-135 bin nodes sending live telemetry
to the local dashboard (and optionally to ThingSpeak or an MQTT broker).
"""

import json
import random
import time
import urllib.request

DASHBOARD_URL = "http://localhost:3000/api/telemetry"
BIN_DEPTH_CM = 30.0

NODES = [
    {"bin_id": "node1", "name": "Bin 1 — Main Gate", "zone": "North Campus", "level": 72.0, "lat": 28.6152, "lon": 77.2095},
    {"bin_id": "node2", "name": "Bin 2 — Engineering Block", "zone": "Central Plaza", "level": 48.0, "lat": 28.6140, "lon": 77.2112},
    {"bin_id": "node3", "name": "Bin 3 — Cafeteria", "zone": "Food Court", "level": 82.0, "lat": 28.6128, "lon": 77.2088},
    {"bin_id": "node4", "name": "Bin 4 — Library Lawn", "zone": "West Wing", "level": 22.0, "lat": 28.6146, "lon": 77.2072},
    {"bin_id": "node5", "name": "Bin 5 — Sports Complex", "zone": "South Gate", "level": 55.0, "lat": 28.6115, "lon": 77.2104},
]


def post_telemetry(payload: dict) -> None:
    data = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(
        DASHBOARD_URL,
        data=data,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=3) as resp:
        resp.read()


def main():
    print(f"Starting Multi-Bin IoT Simulator -> {DASHBOARD_URL}")
    print("Press Ctrl+C to stop.\n")

    while True:
        for node in NODES:
            # Simulate gradual waste accumulation
            node["level"] = min(98.0, node["level"] + random.uniform(0.5, 3.5))
            distance_cm = round(BIN_DEPTH_CM * (1.0 - node["level"] / 100.0), 1)
            payload = {
                "bin_id": node["bin_id"],
                "name": node["name"],
                "zone": node["zone"],
                "level": round(node["level"], 1),
                "distance_cm": distance_cm,
                "temp": round(random.uniform(25.0, 33.0), 1),
                "hum": round(random.uniform(50.0, 75.0), 1),
                "gas_ppm": int(100 + node["level"] * 2.5 + random.randint(-10, 15)),
                "lat": node["lat"],
                "lon": node["lon"],
            }
            try:
                post_telemetry(payload)
                status = "FULL!" if payload["level"] > 80 else "OK"
                print(f"[{node['bin_id']}] level={payload['level']}% dist={distance_cm}cm ({status})")
            except Exception as exc:
                print(f"[{node['bin_id']}] Dashboard unreachable: {exc}")

            # Reset bin automatically after reaching 96% to simulate pickup
            if node["level"] >= 96.0:
                node["level"] = 5.0

        print("-" * 50)
        time.sleep(3)


if __name__ == "__main__":
    main()
