const fs = require("fs");
const path = require("path");
const csv = require("csv-parser");

const DATASET_PATH = path.join(
  __dirname,
  "../../../dataset/uld_hybrid_tracking_dataset_5000.csv"
);

const AIRPORT_COORDINATES = {
  TPE: { latitude: 25.0797, longitude: 121.2342, city: "Taipei", country: "Taiwan" },
  NRT: { latitude: 35.772, longitude: 140.3929, city: "Tokyo", country: "Japan" },
  HND: { latitude: 35.5494, longitude: 139.7798, city: "Tokyo", country: "Japan" },
  HKG: { latitude: 22.308, longitude: 113.9185, city: "Hong Kong", country: "Hong Kong" },
  SIN: { latitude: 1.3644, longitude: 103.9915, city: "Singapore", country: "Singapore" },
  DXB: { latitude: 25.2532, longitude: 55.3657, city: "Dubai", country: "United Arab Emirates" },
  FRA: { latitude: 50.0379, longitude: 8.5622, city: "Frankfurt", country: "Germany" },
  LHR: { latitude: 51.47, longitude: -0.4543, city: "London", country: "United Kingdom" },
  LAX: { latitude: 33.9416, longitude: -118.4085, city: "Los Angeles", country: "United States" },
  AMS: { latitude: 52.3105, longitude: 4.7683, city: "Amsterdam", country: "Netherlands" },
  JFK: { latitude: 40.6413, longitude: -73.7781, city: "New York", country: "United States" },
  ORD: { latitude: 41.9742, longitude: -87.9073, city: "Chicago", country: "United States" },
  CDG: { latitude: 49.0097, longitude: 2.5479, city: "Paris", country: "France" },
  ICN: { latitude: 37.4602, longitude: 126.4407, city: "Seoul", country: "South Korea" },
  BKK: { latitude: 13.69, longitude: 100.7501, city: "Bangkok", country: "Thailand" },
  KUL: { latitude: 2.7456, longitude: 101.7072, city: "Kuala Lumpur", country: "Malaysia" },
  MNL: { latitude: 14.5086, longitude: 121.0194, city: "Manila", country: "Philippines" },
  SYD: { latitude: -33.9399, longitude: 151.1753, city: "Sydney", country: "Australia" },
  MEL: { latitude: -37.6733, longitude: 144.8433, city: "Melbourne", country: "Australia" },
};

const ROUTE_FLIGHT_BASES = {
  "TPE-NRT": 100,
  "TPE-HND": 220,
  "TPE-HKG": 900,
  "TPE-SIN": 750,
  "TPE-BKK": 830,
  "TPE-ICN": 160,
  "TPE-LAX": 8,
  "TPE-JFK": 12,
  "TPE-FRA": 61,
  "TPE-LHR": 69,
  "TPE-DXB": 721,
  "TPE-AMS": 73,
  "TPE-CDG": 71,
  "NRT-TPE": 101,
  "HKG-TPE": 904,
  "SIN-TPE": 754,
  "LAX-TPE": 7,
  "FRA-TPE": 62,
};

const ROUTE_DURATION_HOURS = {
  "TPE-NRT": 3.2,
  "TPE-HND": 3.1,
  "TPE-HKG": 1.9,
  "TPE-SIN": 4.8,
  "TPE-BKK": 3.8,
  "TPE-ICN": 2.6,
  "TPE-LAX": 11.5,
  "TPE-JFK": 14.5,
  "TPE-FRA": 13.2,
  "TPE-LHR": 14.0,
  "TPE-DXB": 8.8,
  "TPE-AMS": 13.8,
  "TPE-CDG": 14.2,
  "NRT-TPE": 3.4,
  "HKG-TPE": 1.8,
  "SIN-TPE": 4.7,
  "LAX-TPE": 13.5,
  "FRA-TPE": 12.8,
};

const AIRCRAFT_TYPES = ["A350-900", "B777-300ER", "A330-300", "B747-400F", "B777F"];

let cachedULDs = [];

function normalizeNumber(value, fallback = 0) {
  if (value === undefined || value === null || value === "") return fallback;
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

function normalizeString(value, fallback = "Unknown") {
  if (value === undefined || value === null || value === "") return fallback;
  return String(value).trim();
}

function parseDate(value, index = 0) {
  if (value) {
    const normalized = String(value).replace(" ", "T");
    const parsed = new Date(normalized);

    if (!Number.isNaN(parsed.getTime())) {
      return parsed;
    }
  }

  const fallback = new Date("2026-02-22T08:00:00");
  fallback.setMinutes(fallback.getMinutes() + index * 3);
  return fallback;
}

function addHours(date, hours) {
  const next = new Date(date);
  next.setMinutes(next.getMinutes() + Math.round(hours * 60));
  return next;
}

function formatDate(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
    return "";
  }

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");

  return `${year}-${month}-${day} ${hours}:${minutes}:00`;
}

function hashText(text) {
  return String(text)
    .split("")
    .reduce((sum, char) => sum + char.charCodeAt(0), 0);
}

function getAirport(row) {
  return normalizeString(
    row.current_airport ||
      row.airport ||
      row.location_airport ||
      row.origin_airport ||
      row.origin ||
      "TPE"
  ).toUpperCase();
}

function getDestinationAirport(row) {
  return normalizeString(
    row.destination_airport ||
      row.destination ||
      row.dest_airport ||
      "HKG"
  ).toUpperCase();
}

function getTechnologyLayer(row) {
  const directLayer = normalizeString(
    row.technology_layer ||
      row.technology ||
      row.current_layer ||
      row.layer ||
      row.current_tracking_layer ||
      row.tracking_layer ||
      "",
    ""
  );

  if (directLayer) return directLayer;

  const zone = normalizeString(
    row.zone || row.current_zone || row.next_zone || "",
    ""
  ).toUpperCase();

  const rfidActive = normalizeNumber(row.rfid_reader_active, 0);
  const rfidSuccess = normalizeNumber(row.rfid_scan_success, 0);
  const rfidReadCount = normalizeNumber(row.rfid_read_count, 0);

  const bleAnchorCount = normalizeNumber(row.ble_anchor_count, 0);
  const bleRssi = normalizeString(row.ble_rssi_last_dbm, "");

  const nbSignal = normalizeString(
    row.nb_iot_signal_quality ||
      row.nb_iot_signal ||
      row.nbiot_signal ||
      row.nb_signal_quality ||
      "",
    ""
  );

  const nbFail = normalizeNumber(
    row.nb_fail_count || row.nb_iot_fail_count || row.nbiot_fail_count,
    0
  );

  const satelliteTriggered = normalizeNumber(
    row.satellite_triggered ||
      row.iridium_triggered ||
      row.iridium_fallback ||
      row.satellite_fallback,
    0
  );

  if (satelliteTriggered === 1 || zone.includes("REMOTE")) return "Iridium";

  if (
    nbSignal !== "" ||
    nbFail > 0 ||
    zone.includes("TRUCK") ||
    zone.includes("APRON") ||
    zone.includes("TRANSIT") ||
    zone.includes("OUTDOOR")
  ) {
    return "NB-IoT";
  }

  if (
    bleAnchorCount > 0 ||
    bleRssi !== "" ||
    zone.includes("WAREHOUSE") ||
    zone.includes("INDOOR")
  ) {
    return "BLE";
  }

  if (
    rfidActive === 1 ||
    rfidSuccess === 1 ||
    rfidReadCount > 0 ||
    zone.includes("GATE")
  ) {
    return "RFID";
  }

  return "NB-IoT";
}

function extractMetrics(row) {
  return {
    battery: normalizeNumber(row.battery_pct || row.batteryPct || row.battery, 100),

    dwell: normalizeNumber(
      row.dwell_time_hrs || row.dwellHours || row.dwell,
      0
    ),

    noSignal: normalizeNumber(
      row.time_since_last_signal_hrs ||
        row.noSignalHours ||
        row.last_signal_hours ||
        row.last_signal_hrs,
      0
    ),

    routeDeviation: normalizeNumber(
      row.route_deviation_score || row.routeDeviation || row.route_risk_score,
      0
    ),

    nbFailCount: normalizeNumber(
      row.nb_fail_count || row.nbFailCount || row.nb_iot_fail_count,
      0
    ),

    shockEvents: normalizeNumber(row.shock_events || row.shockEvents, 0),

    temperature: normalizeNumber(row.temperature_c || row.temperatureC, 22),

    ifRiskScore: normalizeNumber(
      row.if_risk_score || row.ifRiskScore || row.isolation_forest_score,
      0
    ),
  };
}

function getCriticalReasons(metrics) {
  const reasons = [];

  if (metrics.battery < 15) reasons.push("Battery below 15%");
  if (metrics.dwell >= 72) reasons.push("72h critical dwell");
  if (metrics.noSignal >= 168) reasons.push("168h missing/no-signal");
  if (metrics.routeDeviation > 0.65) reasons.push("Critical route deviation");
  if (metrics.nbFailCount >= 3) reasons.push("NB-IoT repeated failure");
  if (metrics.shockEvents >= 4) reasons.push("Shock event threshold");
  if (metrics.temperature < -2 || metrics.temperature > 35) {
    reasons.push("Temperature threshold breach");
  }

  return reasons;
}

function getEarlyWarningReasons(metrics) {
  const reasons = [];

  if (metrics.dwell >= 60) reasons.push("60h dwell early warning");
  if (metrics.noSignal >= 120) reasons.push("120h no-signal early warning");
  if (metrics.routeDeviation > 0.55) reasons.push("Route risk early warning");
  if (metrics.ifRiskScore >= 0.4) reasons.push("AI/anomaly risk warning");

  return reasons;
}

function calculateStatus(row) {
  const metrics = extractMetrics(row);
  const criticalReasons = getCriticalReasons(metrics);
  const earlyWarningReasons = getEarlyWarningReasons(metrics);

  if (criticalReasons.length > 0) return "Critical";
  if (earlyWarningReasons.length > 0) return "Operational Warning";
  return "Normal";
}

function calculateAlertType(status, criticalReasons, earlyWarningReasons) {
  if (status === "Critical") {
    return criticalReasons.length > 0 ? criticalReasons[0] : "Critical Alert";
  }

  if (status === "Operational Warning") {
    return earlyWarningReasons.length > 0
      ? earlyWarningReasons[0]
      : "Operational Warning";
  }

  return "None";
}

function getRouteKey(originAirport, destinationAirport) {
  return `${originAirport}-${destinationAirport}`;
}

function generateFlightNumber(originAirport, destinationAirport, timestamp, index) {
  const routeKey = getRouteKey(originAirport, destinationAirport);
  const base = ROUTE_FLIGHT_BASES[routeKey] || 300 + (hashText(routeKey) % 500);
  const rotation = index % 9;
  const flightNumeric = base + rotation;

  return `CI${String(flightNumeric).padStart(3, "0")}`;
}

function getRouteDuration(originAirport, destinationAirport) {
  const routeKey = getRouteKey(originAirport, destinationAirport);
  return ROUTE_DURATION_HOURS[routeKey] || 4 + (hashText(routeKey) % 8);
}

function calculateFlightStatus(zone, currentAirport, originAirport, destinationAirport, status) {
  const normalizedZone = String(zone || "").toUpperCase();

  if (status === "Critical" && normalizedZone.includes("REMOTE")) {
    return "Exception Recovery";
  }

  if (currentAirport === destinationAirport) {
    return "Arrived";
  }

  if (
    normalizedZone.includes("TRANSIT") ||
    normalizedZone.includes("TRUCK") ||
    normalizedZone.includes("APRON") ||
    normalizedZone.includes("OUTDOOR")
  ) {
    return "In Transit";
  }

  if (
    normalizedZone.includes("GATE") ||
    normalizedZone.includes("RFID") ||
    normalizedZone.includes("LOADING")
  ) {
    return "Loading";
  }

  if (
    normalizedZone.includes("WAREHOUSE") ||
    normalizedZone.includes("INDOOR") ||
    normalizedZone.includes("BLE")
  ) {
    return "Assigned";
  }

  if (currentAirport === originAirport) {
    return "Assigned";
  }

  return "Scheduled";
}

function calculateLoadStatus(zone, status, metrics, index) {
  const normalizedZone = String(zone || "").toUpperCase();

  if (status === "Critical") {
    return "Exception";
  }

  if (normalizedZone.includes("TRANSIT") || normalizedZone.includes("TRUCK")) {
    return "In Transit";
  }

  if (normalizedZone.includes("APRON") || normalizedZone.includes("GATE")) {
    return "Loaded";
  }

  if (normalizedZone.includes("WAREHOUSE") || normalizedZone.includes("INDOOR")) {
    return index % 3 === 0 ? "Empty" : "Assigned";
  }

  if (metrics.dwell < 12 && metrics.battery > 40) {
    return index % 4 === 0 ? "Empty" : "Assigned";
  }

  return "Assigned";
}

function calculateLifecycleStatus(loadStatus, flightStatus, status) {
  if (status === "Critical") return "Exception Handling";
  if (loadStatus === "Empty") return "Available for Reuse";
  if (flightStatus === "Arrived") return "Arrived / Awaiting Offload";
  if (flightStatus === "In Transit") return "In Transit";
  if (flightStatus === "Loading") return "Loaded to Flight";
  if (flightStatus === "Assigned") return "Assigned to Flight";
  return "Planned";
}

function calculateReuseRecommendation(status, metrics, loadStatus, destinationAirport) {
  if (status === "Critical") {
    return "Do not reuse until exception is resolved.";
  }

  if (status === "Operational Warning") {
    return "Inspect before reuse and prioritize monitoring.";
  }

  if (loadStatus === "Empty" && metrics.battery >= 30 && metrics.noSignal < 24) {
    return "Reusable for next turn after standard handling check.";
  }

  if (loadStatus === "In Transit" || loadStatus === "Loaded") {
    return `Potentially reusable after arrival at ${destinationAirport} and offload buffer.`;
  }

  return "Available for assignment after operational check.";
}

function enrichFlightAssignment(baseRecord, row, index) {
  const eventDate = parseDate(baseRecord.timestamp, index);
  const originAirport = baseRecord.originAirport;
  const destinationAirport = baseRecord.destinationAirport;
  const routeDuration = getRouteDuration(originAirport, destinationAirport);

  const scheduledDeparture = addHours(eventDate, 1 + (index % 6) * 0.25);
  const scheduledArrival = addHours(scheduledDeparture, routeDuration);
  const nextTurnTime = addHours(scheduledArrival, 2);

  const flightNumber = normalizeString(
    row.flight_number || row.flightNumber || row.flight_no || "",
    ""
  ) || generateFlightNumber(originAirport, destinationAirport, baseRecord.timestamp, index);

  const airlineCode = flightNumber.replace(/[0-9]/g, "") || "CI";
  const aircraftType = normalizeString(
    row.aircraft_type || row.aircraftType || "",
    ""
  ) || AIRCRAFT_TYPES[index % AIRCRAFT_TYPES.length];

  const flightStatus = normalizeString(
    row.flight_status || row.flightStatus || "",
    ""
  ) || calculateFlightStatus(
    baseRecord.zone,
    baseRecord.currentAirport,
    originAirport,
    destinationAirport,
    baseRecord.status
  );

  const uldLoadStatus = normalizeString(
    row.uld_load_status || row.uldLoadStatus || "",
    ""
  ) || calculateLoadStatus(baseRecord.zone, baseRecord.status, {
    battery: baseRecord.batteryPct,
    noSignal: baseRecord.timeSinceLastSignalHrs,
    dwell: baseRecord.dwellTimeHrs,
  }, index);

  const uldLifecycleStatus = normalizeString(
    row.uld_lifecycle_status || row.uldLifecycleStatus || "",
    ""
  ) || calculateLifecycleStatus(uldLoadStatus, flightStatus, baseRecord.status);

  const isEmpty = uldLoadStatus === "Empty";
  const isReusable =
    baseRecord.status === "Normal" &&
    baseRecord.batteryPct >= 30 &&
    baseRecord.timeSinceLastSignalHrs < 24 &&
    (isEmpty || flightStatus === "Arrived" || uldLifecycleStatus.includes("Available"));

  return {
    flightNumber,
    airlineCode,
    aircraftType,

    scheduledDeparture: formatDate(scheduledDeparture),
    scheduledArrival: formatDate(scheduledArrival),
    flightStatus,

    uldLoadStatus,
    uldLifecycleStatus,

    isEmpty,
    isReusable,

    nextTurnAirport: destinationAirport,
    nextTurnTime: formatDate(nextTurnTime),
    reuseRecommendation: calculateReuseRecommendation(
      baseRecord.status,
      {
        battery: baseRecord.batteryPct,
        noSignal: baseRecord.timeSinceLastSignalHrs,
        dwell: baseRecord.dwellTimeHrs,
      },
      uldLoadStatus,
      destinationAirport
    ),

    flightAssignmentSource:
      row.flight_number || row.flightNumber || row.flight_no
        ? "dataset_field"
        : "synthetic_schedule_mapping",
  };
}

function mapRow(row, index) {
  const currentAirport = getAirport(row);
  const destinationAirport = getDestinationAirport(row);
  const airportCoordinates = AIRPORT_COORDINATES[currentAirport];

  const latitudeFromDataset = normalizeNumber(row.latitude || row.lat, null);
  const longitudeFromDataset = normalizeNumber(
    row.longitude || row.lon || row.lng,
    null
  );

  const metrics = extractMetrics(row);
  const criticalReasons = getCriticalReasons(metrics);
  const earlyWarningReasons = getEarlyWarningReasons(metrics);

  const status = calculateStatus(row);
  const technologyLayer = getTechnologyLayer(row);

  const latitude =
    latitudeFromDataset !== null
      ? latitudeFromDataset
      : airportCoordinates
        ? airportCoordinates.latitude
        : null;

  const longitude =
    longitudeFromDataset !== null
      ? longitudeFromDataset
      : airportCoordinates
        ? airportCoordinates.longitude
        : null;

  const locationSource =
    latitudeFromDataset !== null && longitudeFromDataset !== null
      ? "dataset_coordinates"
      : airportCoordinates
        ? "airport_code_mapping"
        : "unknown";

  const baseRecord = {
    id: normalizeString(row.uld_id || row.ULD_ID || row.id, `ULD-${index + 1}`),

    recordId: normalizeString(row.record_id || row.recordId, `REC-${index + 1}`),
    timestamp: normalizeString(row.timestamp || row.time, ""),

    currentAirport,
    currentCity: airportCoordinates ? airportCoordinates.city : "Unknown",
    currentCountry: airportCoordinates ? airportCoordinates.country : "Unknown",

    originAirport: normalizeString(row.origin_airport || row.origin || "TPE").toUpperCase(),
    destinationAirport,

    expectedRoute: normalizeString(row.expected_route || row.expectedRoute, ""),
    actualRoute: normalizeString(row.actual_route || row.actualRoute, ""),
    zone: normalizeString(row.zone || row.current_zone || "UNKNOWN_ZONE"),

    technologyLayer,

    batteryPct: metrics.battery,
    dwellTimeHrs: metrics.dwell,
    timeSinceLastSignalHrs: metrics.noSignal,
    routeDeviationScore: metrics.routeDeviation,
    nbFailCount: metrics.nbFailCount,
    shockEvents: metrics.shockEvents,
    temperatureC: metrics.temperature,
    ifRiskScore: metrics.ifRiskScore,

    latitude,
    longitude,
    locationSource,

    status,
    alertType: calculateAlertType(status, criticalReasons, earlyWarningReasons),
    criticalReasons,
    earlyWarningReasons,

    hasEarlyWarningSignal: earlyWarningReasons.length > 0,
    hasCriticalSignal: criticalReasons.length > 0,

    satelliteTriggered: normalizeNumber(
      row.satellite_triggered ||
        row.iridium_triggered ||
        row.iridium_fallback ||
        row.satellite_fallback,
      0
    ),

    oneRecordSynced: normalizeNumber(
      row.one_record_synced || row.oneRecordSynced || row.one_record_status,
      0
    ),
  };

  const flightAssignment = enrichFlightAssignment(baseRecord, row, index);

  return {
    ...baseRecord,
    ...flightAssignment,
    raw: row,
  };
}

function loadDataset() {
  return new Promise((resolve, reject) => {
    const rows = [];

    if (!fs.existsSync(DATASET_PATH)) {
      reject(new Error(`Dataset not found at ${DATASET_PATH}`));
      return;
    }

    fs.createReadStream(DATASET_PATH)
      .pipe(csv())
      .on("data", (row) => {
        rows.push(mapRow(row, rows.length));
      })
      .on("end", () => {
        cachedULDs = rows;
        resolve(rows);
      })
      .on("error", reject);
  });
}

function getCachedULDs() {
  return cachedULDs;
}

function getSummary(ulds = cachedULDs) {
  const total = ulds.length;

  const normal = ulds.filter((u) => u.status === "Normal").length;
  const operationalWarnings = ulds.filter(
    (u) => u.status === "Operational Warning"
  ).length;
  const criticalAlerts = ulds.filter((u) => u.status === "Critical").length;

  const earlyWarningSignals = ulds.filter(
    (u) => u.hasEarlyWarningSignal
  ).length;

  const criticalSignals = ulds.filter(
    (u) => u.hasCriticalSignal
  ).length;

  return {
    totalULDs: total,

    normal,
    operationalWarnings,
    criticalAlerts,

    earlyWarningSignals,
    criticalSignals,

    rfidLayer: ulds.filter((u) =>
      u.technologyLayer.toLowerCase().includes("rfid")
    ).length,

    bleLayer: ulds.filter((u) =>
      u.technologyLayer.toLowerCase().includes("ble")
    ).length,

    nbIotLayer: ulds.filter((u) =>
      u.technologyLayer.toLowerCase().includes("nb")
    ).length,

    iridiumLayer: ulds.filter((u) =>
      u.technologyLayer.toLowerCase().includes("iridium")
    ).length,

    missingOrNoSignal: ulds.filter((u) =>
      u.criticalReasons.some((reason) =>
        reason.toLowerCase().includes("missing")
      )
    ).length,

    satelliteTriggered: ulds.filter((u) => u.satelliteTriggered === 1).length,

    airportBasedLocations: ulds.filter(
      (u) => u.locationSource === "airport_code_mapping"
    ).length,

    datasetCoordinateLocations: ulds.filter(
      (u) => u.locationSource === "dataset_coordinates"
    ).length,

    unknownLocations: ulds.filter(
      (u) => u.locationSource === "unknown"
    ).length,

    assignedToFlight: ulds.filter((u) =>
      ["Assigned", "Loading", "In Transit", "Arrived"].includes(u.flightStatus)
    ).length,

    emptyULDs: ulds.filter((u) => u.isEmpty).length,

    reusableULDs: ulds.filter((u) => u.isReusable).length,

    syntheticFlightAssignments: ulds.filter(
      (u) => u.flightAssignmentSource === "synthetic_schedule_mapping"
    ).length,

    datasetFlightAssignments: ulds.filter(
      (u) => u.flightAssignmentSource === "dataset_field"
    ).length,

    locationExplanation:
      "Map coordinates are derived from airport-code mapping or dataset-provided coordinates when available.",

    flightAssignmentExplanation:
      "Flight assignment is generated from origin, destination, timestamp, and route mapping when flight number is not present in the dataset.",
  };
}

function getAirportInventory(ulds = cachedULDs) {
  const grouped = {};

  ulds.forEach((u) => {
    const airport = u.currentAirport || "Unknown";

    if (!grouped[airport]) {
      grouped[airport] = {
        airport,
        city: u.currentCity || "Unknown",
        country: u.currentCountry || "Unknown",
        latitude: u.latitude,
        longitude: u.longitude,

        totalULDs: 0,
        normal: 0,
        operationalWarnings: 0,
        criticalAlerts: 0,

        emptyULDs: 0,
        reusableULDs: 0,
        assignedToFlight: 0,
        inTransit: 0,
        satelliteTriggered: 0,

        topDestinations: {},
        technologyLayers: {
          RFID: 0,
          BLE: 0,
          "NB-IoT": 0,
          Iridium: 0,
          Other: 0,
        },
      };
    }

    grouped[airport].totalULDs += 1;

    if (u.status === "Normal") grouped[airport].normal += 1;
    if (u.status === "Operational Warning") grouped[airport].operationalWarnings += 1;
    if (u.status === "Critical") grouped[airport].criticalAlerts += 1;

    if (u.isEmpty) grouped[airport].emptyULDs += 1;
    if (u.isReusable) grouped[airport].reusableULDs += 1;
    if (u.flightStatus === "Assigned" || u.flightStatus === "Loading") {
      grouped[airport].assignedToFlight += 1;
    }
    if (u.flightStatus === "In Transit") grouped[airport].inTransit += 1;
    if (u.satelliteTriggered === 1) grouped[airport].satelliteTriggered += 1;

    const destination = u.destinationAirport || "Unknown";
    grouped[airport].topDestinations[destination] =
      (grouped[airport].topDestinations[destination] || 0) + 1;

    const layer = u.technologyLayer || "Other";
    if (layer.includes("RFID")) grouped[airport].technologyLayers.RFID += 1;
    else if (layer.includes("BLE")) grouped[airport].technologyLayers.BLE += 1;
    else if (layer.includes("NB")) grouped[airport].technologyLayers["NB-IoT"] += 1;
    else if (layer.includes("Iridium")) grouped[airport].technologyLayers.Iridium += 1;
    else grouped[airport].technologyLayers.Other += 1;
  });

  return Object.values(grouped)
    .map((airport) => {
      const topDestinations = Object.entries(airport.topDestinations)
        .map(([destination, count]) => ({ destination, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 5);

      let riskLevel = "Normal";
      if (airport.criticalAlerts > 0) {
        riskLevel = "Critical";
      } else if (airport.operationalWarnings > 0) {
        riskLevel = "Operational Warning";
      }

      return {
        ...airport,
        topDestinations,
        riskLevel,
      };
    })
    .sort((a, b) => b.totalULDs - a.totalULDs);
}

function getForecast(ulds = cachedULDs) {
  const airports = getAirportInventory(ulds);

  return airports.map((airport) => {
    const estimatedNextTurnDemand = Math.max(
      1,
      Math.round(
        airport.assignedToFlight * 0.35 +
          airport.inTransit * 0.2 +
          airport.totalULDs * 0.08 +
          airport.criticalAlerts * 0.15
      )
    );

    const projectedReusableSupply = Math.max(
      0,
      airport.reusableULDs + Math.round(airport.inTransit * 0.25) - airport.criticalAlerts
    );

    const predictedShortage = Math.max(
      0,
      estimatedNextTurnDemand - projectedReusableSupply
    );

    const predictedSurplus = Math.max(
      0,
      projectedReusableSupply - estimatedNextTurnDemand
    );

    let forecastRisk = "Balanced";
    if (predictedShortage >= 10) {
      forecastRisk = "High Shortage Risk";
    } else if (predictedShortage > 0) {
      forecastRisk = "Shortage Watch";
    } else if (predictedSurplus >= 10) {
      forecastRisk = "Surplus Available";
    }

    let recommendation = "Monitor airport inventory and continue normal operations.";

    if (forecastRisk === "High Shortage Risk") {
      recommendation =
        "Prioritize reusable ULD recovery and consider repositioning from surplus airports.";
    } else if (forecastRisk === "Shortage Watch") {
      recommendation =
        "Prepare additional reusable ULDs and monitor incoming flight arrivals.";
    } else if (forecastRisk === "Surplus Available") {
      recommendation =
        "Airport has reusable surplus; consider allocation to shortage routes.";
    }

    return {
      airport: airport.airport,
      city: airport.city,
      country: airport.country,
      totalULDs: airport.totalULDs,
      reusableULDs: airport.reusableULDs,
      emptyULDs: airport.emptyULDs,
      assignedToFlight: airport.assignedToFlight,
      inTransit: airport.inTransit,
      criticalAlerts: airport.criticalAlerts,

      estimatedNextTurnDemand,
      projectedReusableSupply,
      predictedShortage,
      predictedSurplus,
      forecastRisk,
      recommendation,

      forecastSource:
        "rule_based_inventory_forecast_using_flight_assignment_and_operational_risk",
    };
  });
}

module.exports = {
  loadDataset,
  getCachedULDs,
  getSummary,
  getAirportInventory,
  getForecast,
};