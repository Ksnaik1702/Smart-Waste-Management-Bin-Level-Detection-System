/**
 * Smart Waste Management & Bin Level Detection System
 * Local Live Dashboard Server (Steps 5, 6, 7 & 9)
 * Zero external dependencies — uses Node.js built-in http, fs, path.
 */

const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, "public");
const ALERT_THRESHOLD = 80.0;

// Depot coordinates (Campus / Municipal Yard)
const DEPOT = { name: "Collection Depot", lat: 28.6120, lon: 77.2065 };

// Initial 5-bin campus/city network (Step 9)
const bins = {
  node1: {
    bin_id: "node1",
    name: "Bin 1 — Main Gate",
    zone: "North Campus",
    level: 85.0,
    distance_cm: 4.5,
    temp: 29.8,
    hum: 64.0,
    gas_ppm: 245,
    lat: 28.6152,
    lon: 77.2095,
    updated_at: Date.now(),
    history: [],
  },
  node2: {
    bin_id: "node2",
    name: "Bin 2 — Engineering Block",
    zone: "Central Plaza",
    level: 62.0,
    distance_cm: 11.4,
    temp: 27.5,
    hum: 58.0,
    gas_ppm: 165,
    lat: 28.6140,
    lon: 77.2112,
    updated_at: Date.now(),
    history: [],
  },
  node3: {
    bin_id: "node3",
    name: "Bin 3 — Cafeteria",
    zone: "Food Court",
    level: 91.0,
    distance_cm: 2.7,
    temp: 32.1,
    hum: 72.0,
    gas_ppm: 320,
    lat: 28.6128,
    lon: 77.2088,
    updated_at: Date.now(),
    history: [],
  },
  node4: {
    bin_id: "node4",
    name: "Bin 4 — Library Lawn",
    zone: "West Wing",
    level: 28.0,
    distance_cm: 21.6,
    temp: 25.4,
    hum: 52.0,
    gas_ppm: 110,
    lat: 28.6146,
    lon: 77.2072,
    updated_at: Date.now(),
    history: [],
  },
  node5: {
    bin_id: "node5",
    name: "Bin 5 — Sports Complex",
    zone: "South Gate",
    level: 44.0,
    distance_cm: 16.8,
    temp: 26.8,
    hum: 55.0,
    gas_ppm: 135,
    lat: 28.6115,
    lon: 77.2104,
    updated_at: Date.now(),
    history: [],
  },
};

const alerts = [];
let alertSeq = 1;
let simEnabled = true;

// Built-in live simulation tick (auto-updates bins every 3s when enabled)
setInterval(() => {
  if (!simEnabled) return;
  const now = Date.now();
  for (const bin of Object.values(bins)) {
    const delta = 0.6 + Math.random() * 2.4;
    bin.level = Number(Math.min(98.0, bin.level + delta).toFixed(1));
    bin.distance_cm = Number((30.0 * (1.0 - bin.level / 100.0)).toFixed(1));
    bin.temp = Number((25.0 + Math.random() * 7.5).toFixed(1));
    bin.hum = Number((50.0 + Math.random() * 24.0).toFixed(1));
    bin.gas_ppm = Math.round(100 + bin.level * 2.4 + (Math.random() * 20 - 10));
    bin.updated_at = now;
    bin.history.push({ ts: now, level: bin.level, temp: bin.temp });
    if (bin.history.length > 30) bin.history.shift();

    if (bin.level > ALERT_THRESHOLD) {
      const hasOpenAlert = alerts.some(
        (a) => a.bin_id === bin.bin_id && !a.acknowledged
      );
      if (!hasOpenAlert) {
        alerts.push({
          id: alertSeq++,
          bin_id: bin.bin_id,
          name: bin.name,
          level: bin.level,
          message: `⚠️ ${bin.name} is almost full (${bin.level.toFixed(1)}%)! Please schedule pickup.`,
          acknowledged: false,
          created_at: now,
        });
      }
    }

    // Simulate truck pickup after reaching 96%
    if (bin.level >= 96.0) {
      bin.level = 6.0;
      bin.distance_cm = 28.2;
      for (const a of alerts) {
        if (a.bin_id === bin.bin_id) a.acknowledged = true;
      }
    }
  }
}, 3000);

// Seed initial history & alerts
for (const bin of Object.values(bins)) {
  const now = Date.now();
  for (let i = 5; i >= 0; i--) {
    bin.history.push({
      ts: now - i * 15000,
      level: Math.max(0, Number((bin.level - i * 2.5).toFixed(1))),
      temp: bin.temp,
    });
  }
  if (bin.level > ALERT_THRESHOLD) {
    alerts.push({
      id: alertSeq++,
      bin_id: bin.bin_id,
      name: bin.name,
      level: bin.level,
      message: `⚠️ ${bin.name} is almost full (${bin.level.toFixed(1)}%)! Please schedule pickup.`,
      acknowledged: false,
      created_at: now,
    });
  }
}

function estimateTimeToFullHours(history) {
  if (!history || history.length < 2) return null;
  const t0 = history[0].ts;
  const xs = history.map((p) => (p.ts - t0) / 3600000.0);
  const ys = history.map((p) => p.level);
  const n = xs.length;
  const meanX = xs.reduce((a, b) => a + b, 0) / n;
  const meanY = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    num += (xs[i] - meanX) * (ys[i] - meanY);
    den += (xs[i] - meanX) ** 2;
  }
  if (den === 0) return null;
  const slope = num / den;
  if (slope <= 0.05) return null;
  const current = ys[n - 1];
  if (current >= 100) return 0;
  return Number(((100 - current) / slope).toFixed(2));
}

function distSq(a, b) {
  return (a.lat - b.lat) ** 2 + (a.lon - b.lon) ** 2;
}

function computeOptimizedRoute() {
  // Prioritize bins > 50% (Red > 80% and Yellow 50-80%) using nearest-neighbor from Depot
  const pending = Object.values(bins).filter((b) => b.level >= 50.0);
  const route = [DEPOT];
  const remaining = [...pending];
  let current = DEPOT;

  while (remaining.length > 0) {
    remaining.sort((a, b) => distSq(current, a) - distSq(current, b));
    const next = remaining.shift();
    route.push({
      bin_id: next.bin_id,
      name: next.name,
      level: next.level,
      lat: next.lat,
      lon: next.lon,
    });
    current = next;
  }

  let googleMapsUrl = "";
  if (route.length > 1) {
    const origin = `${DEPOT.lat},${DEPOT.lon}`;
    const dest = `${route[route.length - 1].lat},${route[route.length - 1].lon}`;
    const waypoints = route
      .slice(1, -1)
      .map((p) => `${p.lat},${p.lon}`)
      .join("|");
    googleMapsUrl = `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${dest}${
      waypoints ? `&waypoints=${encodeURIComponent(waypoints)}` : ""
    }&travelmode=driving`;
  }

  return { stops: route, googleMapsUrl };
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  });
  res.end(JSON.stringify(data));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 1e6) reject(new Error("Payload too large"));
    });
    req.on("end", () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (err) {
        reject(err);
      }
    });
  });
}

const server = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") {
    return sendJson(res, 204, {});
  }

  const urlPath = req.url.split("?")[0];

  if (req.method === "GET" && urlPath === "/api/state") {
    const enrichedBins = Object.values(bins).map((b) => ({
      ...b,
      status: b.level > 80 ? "RED" : b.level >= 50 ? "YELLOW" : "GREEN",
      time_to_full_hours: estimateTimeToFullHours(b.history),
    }));
    return sendJson(res, 200, {
      depot: DEPOT,
      bins: enrichedBins,
      alerts: alerts.slice(-20).reverse(),
      route: computeOptimizedRoute(),
      sim_enabled: simEnabled,
      server_time: Date.now(),
    });
  }

  if (req.method === "POST" && urlPath === "/api/sim/toggle") {
    simEnabled = !simEnabled;
    return sendJson(res, 200, { ok: true, sim_enabled: simEnabled });
  }

  if (req.method === "GET" && urlPath === "/api/route.geojson") {
    const route = computeOptimizedRoute();
    const features = route.stops.map((s, idx) => ({
      type: "Feature",
      properties: {
        stop_order: idx,
        bin_id: s.bin_id || "depot",
        name: s.name,
        level: s.level ?? 0,
      },
      geometry: {
        type: "Point",
        coordinates: [s.lon, s.lat],
      },
    }));
    if (route.stops.length > 1) {
      features.push({
        type: "Feature",
        properties: { name: "Optimized Collection Route" },
        geometry: {
          type: "LineString",
          coordinates: route.stops.map((s) => [s.lon, s.lat]),
        },
      });
    }
    res.writeHead(200, {
      "Content-Type": "application/geo+json",
      "Content-Disposition": 'attachment; filename="collection_route.geojson"',
      "Access-Control-Allow-Origin": "*",
    });
    return res.end(JSON.stringify({ type: "FeatureCollection", features }, null, 2));
  }

  if (req.method === "POST" && urlPath === "/api/telemetry") {
    try {
      const data = await readBody(req);
      const binId = data.bin_id || "node1";
      const now = Date.now();
      const existing = bins[binId] || {
        bin_id: binId,
        name: data.name || `Bin ${binId}`,
        zone: data.zone || "Campus Zone",
        lat: Number(data.lat ?? 28.6139),
        lon: Number(data.lon ?? 77.209),
        history: [],
      };

      const level = Math.max(0, Math.min(100, Number(data.level ?? 0)));
      const distance_cm =
        data.distance_cm !== undefined
          ? Number(data.distance_cm)
          : Number(((100 - level) * 0.3).toFixed(1));

      existing.level = Number(level.toFixed(1));
      existing.distance_cm = Number(distance_cm.toFixed(1));
      existing.temp = Number((data.temp ?? existing.temp ?? 27.0).toFixed(1));
      existing.hum = Number((data.hum ?? existing.hum ?? 58.0).toFixed(1));
      existing.gas_ppm = Number(data.gas_ppm ?? existing.gas_ppm ?? 150);
      existing.updated_at = now;
      existing.history.push({ ts: now, level: existing.level, temp: existing.temp });
      if (existing.history.length > 30) existing.history.shift();
      bins[binId] = existing;

      if (existing.level > ALERT_THRESHOLD) {
        const hasOpenAlert = alerts.some(
          (a) => a.bin_id === binId && !a.acknowledged
        );
        if (!hasOpenAlert) {
          alerts.push({
            id: alertSeq++,
            bin_id: binId,
            name: existing.name,
            level: existing.level,
            message: `⚠️ ${existing.name} is almost full (${existing.level.toFixed(1)}%)! Please schedule pickup.`,
            acknowledged: false,
            created_at: now,
          });
        }
      }

      return sendJson(res, 200, { ok: true, bin_id: binId, level: existing.level });
    } catch (err) {
      return sendJson(res, 400, { error: err.message });
    }
  }

  const ackMatch = urlPath.match(/^\/api\/alerts\/(\d+)\/ack$/);
  if (req.method === "POST" && ackMatch) {
    const id = Number(ackMatch[1]);
    const alert = alerts.find((a) => a.id === id);
    if (!alert) return sendJson(res, 404, { error: "Alert not found" });
    alert.acknowledged = !alert.acknowledged;
    return sendJson(res, 200, { ok: true, alert });
  }

  const emptyMatch = urlPath.match(/^\/api\/bins\/([^/]+)\/empty$/);
  if (req.method === "POST" && emptyMatch) {
    const binId = emptyMatch[1];
    const bin = bins[binId];
    if (!bin) return sendJson(res, 404, { error: "Bin not found" });
    bin.level = 5.0;
    bin.distance_cm = 28.5;
    bin.gas_ppm = 105;
    bin.updated_at = Date.now();
    bin.history.push({ ts: bin.updated_at, level: 5.0, temp: bin.temp });
    for (const a of alerts) {
      if (a.bin_id === binId) a.acknowledged = true;
    }
    return sendJson(res, 200, { ok: true, bin });
  }

  // Static file serving
  const filePath = path.join(
    PUBLIC_DIR,
    urlPath === "/" ? "index.html" : urlPath
  );
  if (filePath.startsWith(PUBLIC_DIR) && fs.existsSync(filePath)) {
    const ext = path.extname(filePath);
    const mime =
      ext === ".html"
        ? "text/html"
        : ext === ".js"
        ? "application/javascript"
        : ext === ".css"
        ? "text/css"
        : "text/plain";
    res.writeHead(200, { "Content-Type": mime });
    return fs.createReadStream(filePath).pipe(res);
  }

  res.writeHead(404);
  res.end("Not Found");
});

server.listen(PORT, () => {
  console.log(`Smart Waste Dashboard running at http://localhost:${PORT}`);
});
