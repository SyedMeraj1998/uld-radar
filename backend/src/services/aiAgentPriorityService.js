const {
  loadDataset,
  getCachedULDs,
  getForecast,
} = require("./datasetService");

function toNumber(value, fallback = 0) {
  const numberValue = Number(value);
  return Number.isFinite(numberValue) ? numberValue : fallback;
}

function toText(value, fallback = "Unknown") {
  if (value === undefined || value === null || value === "") return fallback;
  return String(value);
}

async function ensureDatasetLoaded() {
  let ulds = getCachedULDs();

  if (!Array.isArray(ulds) || ulds.length === 0) {
    ulds = await loadDataset();
  }

  return Array.isArray(ulds) ? ulds : [];
}

function buildForecastMap(forecasts = []) {
  const map = new Map();

  forecasts.forEach((forecast) => {
    if (forecast.airport) {
      map.set(String(forecast.airport).toUpperCase(), forecast);
    }
  });

  return map;
}

function getForecastForUld(uld, forecastMap) {
  const currentAirport = String(uld.currentAirport || "").toUpperCase();
  const destinationAirport = String(uld.destinationAirport || "").toUpperCase();

  return forecastMap.get(currentAirport) || forecastMap.get(destinationAirport) || null;
}

function calculateRiskScore(uld, forecastContext) {
  let score = 0;
  const reasons = [];

  const status = toText(uld.status, "");
  const batteryPct = toNumber(uld.batteryPct, 100);
  const dwellTimeHrs = toNumber(uld.dwellTimeHrs, 0);
  const signalGapHrs = toNumber(uld.timeSinceLastSignalHrs, 0);
  const routeDeviationScore = toNumber(uld.routeDeviationScore, 0);
  const nbFailCount = toNumber(uld.nbFailCount, 0);
  const shockEvents = toNumber(uld.shockEvents, 0);
  const temperatureC = toNumber(uld.temperatureC, 22);
  const satelliteTriggered = toNumber(uld.satelliteTriggered, 0);

  const criticalReasons = Array.isArray(uld.criticalReasons) ? uld.criticalReasons : [];
  const earlyWarningReasons = Array.isArray(uld.earlyWarningReasons)
    ? uld.earlyWarningReasons
    : [];

  const reuseRecommendation = toText(uld.reuseRecommendation, "");

  if (status === "Critical") {
    score += 30;
    reasons.push("Critical review case.");
  }

  if (status === "Operational Warning") {
    score += 15;
    reasons.push("Operational warning case.");
  }

  if (batteryPct <= 22) {
    score += 15;
    reasons.push(`Low battery (${batteryPct}%).`);
  }

  if (signalGapHrs >= 115) {
    score += 20;
    reasons.push(`Long visibility gap (${signalGapHrs} hours).`);
  } else if (signalGapHrs >= 85) {
    score += 10;
    reasons.push(`Visibility gap requires review (${signalGapHrs} hours).`);
  }

  if (dwellTimeHrs >= 82) {
    score += 15;
    reasons.push(`High dwell time (${dwellTimeHrs} hours).`);
  } else if (dwellTimeHrs >= 55) {
    score += 8;
    reasons.push(`Dwell time approaching risk level (${dwellTimeHrs} hours).`);
  }

  if (routeDeviationScore >= 0.6) {
    score += 20;
    reasons.push(`High route deviation score (${routeDeviationScore}).`);
  } else if (routeDeviationScore >= 0.38) {
    score += 10;
    reasons.push(`Route deviation requires review (${routeDeviationScore}).`);
  }

  if (nbFailCount >= 2) {
    score += 10;
    reasons.push(`NB-IoT failure count is high (${nbFailCount}).`);
  }

  if (satelliteTriggered === 1) {
    score += 10;
    reasons.push("Satellite fallback was triggered.");
  }

  if (shockEvents >= 3) {
    score += 8;
    reasons.push(`Shock event count is high (${shockEvents}).`);
  }

  if (temperatureC >= 31 || temperatureC <= -2) {
    score += 8;
    reasons.push(`Temperature requires review (${temperatureC}°C).`);
  }

  if (criticalReasons.length > 0) {
    score += Math.min(criticalReasons.length * 5, 15);
    reasons.push(...criticalReasons.slice(0, 3).map((reason) => `Critical rule: ${reason}`));
  }

  if (earlyWarningReasons.length > 0) {
    score += Math.min(earlyWarningReasons.length * 3, 9);
    reasons.push(...earlyWarningReasons.slice(0, 2).map((reason) => `Early warning: ${reason}`));
  }

  if (reuseRecommendation.toLowerCase().includes("do not reuse")) {
    score += 10;
    reasons.push("Reuse recommendation blocks immediate reuse.");
  }

  if (forecastContext?.forecastRisk === "High Shortage Risk") {
    score += 15;
    reasons.push(
      `${forecastContext.airport} airport has High Shortage Risk.`
    );
  } else if (forecastContext?.forecastRisk === "Shortage Watch") {
    score += 8;
    reasons.push(`${forecastContext.airport} airport is under Shortage Watch.`);
  }

  return {
    score: Math.min(score, 100),
    reasons: reasons.length > 0 ? reasons : ["No severe risk factor detected."],
  };
}

function classifyPriority(score) {
  if (score >= 80) return "URGENT";
  if (score >= 50) return "HIGH REVIEW";
  if (score >= 25) return "WATCH";
  return "NORMAL MONITORING";
}

function chooseHumanAction(uld, score, reasons = []) {
  const signalGapHrs = toNumber(uld.timeSinceLastSignalHrs, 0);
  const routeDeviationScore = toNumber(uld.routeDeviationScore, 0);
  const batteryPct = toNumber(uld.batteryPct, 100);
  const nbFailCount = toNumber(uld.nbFailCount, 0);
  const satelliteTriggered = toNumber(uld.satelliteTriggered, 0);
  const shockEvents = toNumber(uld.shockEvents, 0);
  const temperatureC = toNumber(uld.temperatureC, 22);

  if (signalGapHrs >= 115) {
    return "Manual Last-Known-Location Verification";
  }

  if (routeDeviationScore >= 0.6) {
    return "Route and Flight Assignment Verification";
  }

  if (batteryPct <= 22) {
    return "Tracker Battery Inspection";
  }

  if (nbFailCount >= 2 || satelliteTriggered === 1) {
    return "Connectivity Fallback Review";
  }

  if (shockEvents >= 3) {
    return "Physical Inspection Before Reuse";
  }

  if (temperatureC >= 31 || temperatureC <= -2) {
    return "Environmental Condition Review";
  }

  if (score >= 80) {
    return "Manual Recovery Review";
  }

  if (score >= 50) {
    return "Operator Review";
  }

  return "Continue Monitoring";
}

function normalizePriorityCase(uld, rank, forecastContext) {
  const risk = calculateRiskScore(uld, forecastContext);
  const priority = classifyPriority(risk.score);
  const humanAction = chooseHumanAction(uld, risk.score, risk.reasons);

  return {
    rank,
    id: toText(uld.id || uld.uldId, "Unknown ULD"),
    recordId: toText(uld.recordId, "Unknown Record"),
    status: toText(uld.status, "Unknown"),
    flightNumber: toText(uld.flightNumber, "N/A"),
    originAirport: toText(uld.originAirport, "N/A"),
    currentAirport: toText(uld.currentAirport, "N/A"),
    currentCity: toText(uld.currentCity, "Unknown"),
    destinationAirport: toText(uld.destinationAirport, "N/A"),
    technologyLayer: toText(uld.technologyLayer, "Unknown"),
    uldLoadStatus: toText(uld.uldLoadStatus, "Unknown"),
    uldLifecycleStatus: toText(uld.uldLifecycleStatus, "Unknown"),
    batteryPct: toNumber(uld.batteryPct, 0),
    dwellTimeHrs: toNumber(uld.dwellTimeHrs, 0),
    timeSinceLastSignalHrs: toNumber(uld.timeSinceLastSignalHrs, 0),
    routeDeviationScore: toNumber(uld.routeDeviationScore, 0),
    satelliteTriggered: toNumber(uld.satelliteTriggered, 0),
    riskScore: risk.score,
    priority,
    keyReasons: risk.reasons.slice(0, 5),
    recommendedHumanAction: humanAction,
    forecastContext: forecastContext
      ? {
          airport: forecastContext.airport,
          forecastRisk: forecastContext.forecastRisk,
          predictedShortage: forecastContext.predictedShortage,
          projectedReusableSupply: forecastContext.projectedReusableSupply,
        }
      : null,
    raw: uld,
  };
}

function buildQueueSummary(priorityQueue) {
  const summary = {
    totalCasesScanned: priorityQueue.length,
    urgentCases: 0,
    highReviewCases: 0,
    watchCases: 0,
    normalMonitoringCases: 0,
    humanApprovalPending: 0,
  };

  priorityQueue.forEach((item) => {
    if (item.priority === "URGENT") summary.urgentCases += 1;
    if (item.priority === "HIGH REVIEW") summary.highReviewCases += 1;
    if (item.priority === "WATCH") summary.watchCases += 1;
    if (item.priority === "NORMAL MONITORING") summary.normalMonitoringCases += 1;

    if (item.priority === "URGENT" || item.priority === "HIGH REVIEW") {
      summary.humanApprovalPending += 1;
    }
  });

  return summary;
}

function buildManagerBrief(priorityQueue, queueSummary) {
  const topCases = priorityQueue.slice(0, 5);

  const recommendedFocus = [];

  if (queueSummary.urgentCases > 0) {
    recommendedFocus.push("Handle urgent ULD recovery cases first.");
  }

  if (topCases.some((item) => item.timeSinceLastSignalHrs >= 115)) {
    recommendedFocus.push("Verify long visibility-gap cases with station operators.");
  }

  if (topCases.some((item) => item.routeDeviationScore >= 0.6)) {
    recommendedFocus.push("Confirm route and flight assignment for high deviation cases.");
  }

  if (topCases.some((item) => item.satelliteTriggered === 1)) {
    recommendedFocus.push("Review Iridium fallback cases and connectivity logs.");
  }

  if (topCases.some((item) => item.forecastContext?.forecastRisk === "High Shortage Risk")) {
    recommendedFocus.push("Prioritize reusable ULD recovery at shortage-risk airports.");
  }

  if (recommendedFocus.length === 0) {
    recommendedFocus.push("Continue monitoring and review operational warnings.");
  }

  return {
    title: "AI Agent Manager Brief",
    summary:
      "The AI Agent scanned active ULD exception cases, ranked them by operational urgency, and prepared human-action priorities.",
    recommendedFocus,
    topCases: topCases.map((item) => ({
      rank: item.rank,
      id: item.id,
      status: item.status,
      riskScore: item.riskScore,
      priority: item.priority,
      recommendedHumanAction: item.recommendedHumanAction,
    })),
    humanInLoopNote:
      "The AI Agent prepares investigation priorities. Final recovery, verification, or escalation actions remain human-approved.",
  };
}

async function getPriorityQueue(options = {}) {
  const limit = Number(options.limit) || 50;

  const ulds = await ensureDatasetLoaded();
  const forecasts = getForecast(ulds);
  const forecastMap = buildForecastMap(forecasts);

  const alertLikeCases = ulds.filter((uld) => {
    const status = toText(uld.status, "");
    return status === "Critical" || status === "Operational Warning";
  });

  const scoredCases = alertLikeCases
    .map((uld) => {
      const forecastContext = getForecastForUld(uld, forecastMap);
      return normalizePriorityCase(uld, 0, forecastContext);
    })
    .sort((a, b) => b.riskScore - a.riskScore)
    .map((item, index) => ({
      ...item,
      rank: index + 1,
    }));

  const queueSummary = buildQueueSummary(scoredCases);
  const managerBrief = buildManagerBrief(scoredCases, queueSummary);

  return {
    success: true,
    agentStatus: "COMPLETED",
    provider: "backend-priority-scanner",
    generatedAt: new Date().toISOString(),
    scannedDatasetSize: ulds.length,
    activeExceptionCases: scoredCases.length,
    queueSummary,
    managerBrief,
    priorityQueue: scoredCases.slice(0, limit),
  };
}

module.exports = {
  getPriorityQueue,
};