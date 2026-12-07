const AIRPORT_METADATA = {
  TPE: { city: "Taipei", country: "Taiwan" },
  NRT: { city: "Tokyo", country: "Japan" },
  HKG: { city: "Hong Kong", country: "Hong Kong" },
  SIN: { city: "Singapore", country: "Singapore" },
  DXB: { city: "Dubai", country: "United Arab Emirates" },
  FRA: { city: "Frankfurt", country: "Germany" },
  LHR: { city: "London", country: "United Kingdom" },
  LAX: { city: "Los Angeles", country: "United States" },
  AMS: { city: "Amsterdam", country: "Netherlands" },
  JFK: { city: "New York", country: "United States" },
  ICN: { city: "Seoul", country: "South Korea" },
  BKK: { city: "Bangkok", country: "Thailand" },
  SYD: { city: "Sydney", country: "Australia" },
  KUL: { city: "Kuala Lumpur", country: "Malaysia" },
  MNL: { city: "Manila", country: "Philippines" },
  SFO: { city: "San Francisco", country: "United States" },
  HND: { city: "Tokyo", country: "Japan" },
  MEL: { city: "Melbourne", country: "Australia" },
};

function safeNumber(value, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function parseTimestamp(value) {
  if (!value) return null;

  const parsed = new Date(String(value).replace(" ", "T"));

  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  return parsed;
}

function formatTimestamp(date) {
  if (!date) return "Unknown";

  return date.toISOString().replace("T", " ").slice(0, 19);
}

function getAirportInfo(code) {
  const airport = String(code || "UNKNOWN").toUpperCase();

  return {
    airport,
    city: AIRPORT_METADATA[airport]?.city || "Unknown",
    country: AIRPORT_METADATA[airport]?.country || "Unknown",
  };
}

function isReusable(row) {
  const stage = String(row.uldLoadStatus || "").toLowerCase();
  const status = String(row.status || "").toLowerCase();

  if (status.includes("critical")) return false;

  return (
    stage.includes("empty") ||
    row.isReusable === true ||
    row.reusable === true ||
    row.uldLifecycleStatus === "Reusable"
  );
}

function getRiskLevel(shortage, demand) {
  if (demand <= 0) return "Low";

  const ratio = shortage / demand;

  if (ratio >= 0.7) return "High";
  if (ratio >= 0.35) return "Medium";

  return "Low";
}

function getRecommendation(item) {
  if (item.riskLevel === "High") {
    return `High shortage risk at ${item.airport}. Prioritize reusable ULD recovery and prepare repositioning support.`;
  }

  if (item.riskLevel === "Medium") {
    return `Moderate shortage risk at ${item.airport}. Monitor upcoming flight demand and reusable ULD supply.`;
  }

  return `ULD supply appears stable at ${item.airport}. Continue monitoring next-turn demand.`;
}

function buildRealtimeForecast(rows, options = {}) {
  const forecastHorizonHrs = safeNumber(options.forecastHorizonHrs, 12);
  const replayIntervalMs = safeNumber(options.replayIntervalMs, 5000);

  const rowsWithTime = rows
    .map((row) => ({
      ...row,
      parsedTime: parseTimestamp(row.timestamp),
    }))
    .filter((row) => row.parsedTime)
    .sort((a, b) => a.parsedTime - b.parsedTime);

  if (rowsWithTime.length === 0) {
    return {
      success: true,
      mode: "realtime_dataset_replay",
      simulationTime: "Unknown",
      forecastHorizonHrs,
      summary: {
        activeEvents: 0,
        futureEvents: 0,
        totalDemand: 0,
        totalSafeSupply: 0,
        totalShortage: 0,
        highRiskAirports: 0,
      },
      data: [],
    };
  }

  const uniqueTimes = Array.from(
    new Set(rowsWithTime.map((row) => row.parsedTime.getTime()))
  ).sort((a, b) => a - b);

  const replayIndex = Math.floor(Date.now() / replayIntervalMs) % uniqueTimes.length;
  const currentTime = new Date(uniqueTimes[replayIndex]);
  const horizonEnd = new Date(currentTime.getTime() + forecastHorizonHrs * 60 * 60 * 1000);

  const activeRows = rowsWithTime.filter((row) => row.parsedTime <= currentTime);
  const futureRows = rowsWithTime.filter(
    (row) => row.parsedTime > currentTime && row.parsedTime <= horizonEnd
  );

  const grouped = {};

  function ensureAirport(destinationAirport) {
    const info = getAirportInfo(destinationAirport);

    if (!grouped[info.airport]) {
      grouped[info.airport] = {
        airport: info.airport,
        city: info.city,
        country: info.country,

        predictedDemand: 0,
        safeReusableSupply: 0,
        predictedShortage: 0,
        predictedSurplus: 0,

        assignedFuture: 0,
        loadedFuture: 0,
        inTransitFuture: 0,
        criticalBlocked: 0,
        warnings: 0,
        satelliteTriggered: 0,
        activeULDs: 0,

        avgBatteryTotal: 0,
        avgDwellTotal: 0,
        avgSignalGapTotal: 0,
      };
    }

    return grouped[info.airport];
  }

  activeRows.forEach((row) => {
    const destinationAirport = row.destinationAirport || row.currentAirport || "UNKNOWN";
    const group = ensureAirport(destinationAirport);

    group.activeULDs += 1;

    if (isReusable(row)) {
      group.safeReusableSupply += 1;
    }

    if (row.status === "Critical") {
      group.criticalBlocked += 1;
    }

    if (row.status === "Operational Warning") {
      group.warnings += 1;
    }

    if (safeNumber(row.satelliteTriggered) === 1) {
      group.satelliteTriggered += 1;
    }

    group.avgBatteryTotal += safeNumber(row.batteryPct);
    group.avgDwellTotal += safeNumber(row.dwellTimeHrs);
    group.avgSignalGapTotal += safeNumber(row.timeSinceLastSignalHrs);
  });

  futureRows.forEach((row) => {
    const destinationAirport = row.destinationAirport || row.currentAirport || "UNKNOWN";
    const group = ensureAirport(destinationAirport);
    const stage = String(row.uldLoadStatus || "").toLowerCase();

    if (stage.includes("assigned")) {
      group.assignedFuture += 1;
      group.predictedDemand += 1;
    } else if (stage.includes("loaded")) {
      group.loadedFuture += 1;
      group.predictedDemand += 1;
    } else if (stage.includes("transit")) {
      group.inTransitFuture += 1;
      group.predictedDemand += 1;
    } else {
      group.predictedDemand += 0.4;
    }

    if (row.status === "Critical") {
      group.predictedDemand += 0.35;
    }

    if (row.status === "Operational Warning") {
      group.predictedDemand += 0.2;
    }
  });

  const data = Object.values(grouped)
    .map((group) => {
      const activeCount = Math.max(group.activeULDs, 1);

      const adjustedSafeSupply = Math.max(
        0,
        group.safeReusableSupply - Math.round(group.criticalBlocked * 0.25)
      );

      const predictedDemand = Math.round(group.predictedDemand);
      const predictedShortage = Math.max(0, predictedDemand - adjustedSafeSupply);
      const predictedSurplus = Math.max(0, adjustedSafeSupply - predictedDemand);
      const riskLevel = getRiskLevel(predictedShortage, predictedDemand);

      const item = {
        airport: group.airport,
        city: group.city,
        country: group.country,

        predictedDemand,
        safeReusableSupply: adjustedSafeSupply,
        predictedShortage,
        predictedSurplus,
        riskLevel,

        activeULDs: group.activeULDs,
        futureEvents: group.assignedFuture + group.loadedFuture + group.inTransitFuture,
        assignedFuture: group.assignedFuture,
        loadedFuture: group.loadedFuture,
        inTransitFuture: group.inTransitFuture,

        criticalBlocked: group.criticalBlocked,
        warnings: group.warnings,
        satelliteTriggered: group.satelliteTriggered,

        avgBattery: Number((group.avgBatteryTotal / activeCount).toFixed(1)),
        avgDwell: Number((group.avgDwellTotal / activeCount).toFixed(2)),
        avgSignalGap: Number((group.avgSignalGapTotal / activeCount).toFixed(2)),
      };

      return {
        ...item,
        recommendation: getRecommendation(item),
      };
    })
    .filter((item) => item.predictedDemand > 0 || item.activeULDs > 0)
    .sort((a, b) => b.predictedShortage - a.predictedShortage);

  const summary = {
    activeEvents: activeRows.length,
    futureEvents: futureRows.length,
    totalDemand: data.reduce((sum, item) => sum + item.predictedDemand, 0),
    totalSafeSupply: data.reduce((sum, item) => sum + item.safeReusableSupply, 0),
    totalShortage: data.reduce((sum, item) => sum + item.predictedShortage, 0),
    highRiskAirports: data.filter((item) => item.riskLevel === "High").length,
    mediumRiskAirports: data.filter((item) => item.riskLevel === "Medium").length,
    lowRiskAirports: data.filter((item) => item.riskLevel === "Low").length,
  };

  const countrySummaryMap = {};

  data.forEach((item) => {
    if (!countrySummaryMap[item.country]) {
      countrySummaryMap[item.country] = {
        country: item.country,
        demand: 0,
        safeSupply: 0,
        shortage: 0,
        airports: 0,
      };
    }

    countrySummaryMap[item.country].demand += item.predictedDemand;
    countrySummaryMap[item.country].safeSupply += item.safeReusableSupply;
    countrySummaryMap[item.country].shortage += item.predictedShortage;
    countrySummaryMap[item.country].airports += 1;
  });

  return {
    success: true,
    mode: "realtime_dataset_replay",
    explanation:
      "Forecast is recalculated from timestamped dataset records using the current replay time and next forecast window.",
    simulationTime: formatTimestamp(currentTime),
    horizonEndTime: formatTimestamp(horizonEnd),
    forecastHorizonHrs,
    replayIntervalMs,
    summary,
    countrySummary: Object.values(countrySummaryMap).sort(
      (a, b) => b.shortage - a.shortage
    ),
    data,
  };
}

module.exports = {
  buildRealtimeForecast,
};