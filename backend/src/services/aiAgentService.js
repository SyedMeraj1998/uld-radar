const { GoogleGenerativeAI } = require("@google/generative-ai");

const {
  loadDataset,
  getCachedULDs,
  getSummary,
  getForecast,
} = require("./datasetService");

const DEFAULT_MODEL = process.env.AI_AGENT_MODEL || "gemini-2.5-flash";

function toNumber(value, fallback = 0) {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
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

  return ulds;
}

function findUldByIdentifier(ulds, identifier = "") {
  const target = String(identifier).trim().toLowerCase();

  if (!target) return null;

  return (
    ulds.find((u) => String(u.id || "").toLowerCase() === target) ||
    ulds.find((u) => String(u.recordId || "").toLowerCase() === target) ||
    ulds.find((u) => String(u.flightNumber || "").toLowerCase() === target) ||
    null
  );
}

function normalizeUldCase(input = {}) {
  const uld = input.uld || input.case || input.selectedUld || input;

  return {
    id: toText(uld.id || uld.uldId, "Unknown ULD"),
    recordId: toText(uld.recordId, "Unknown Record"),
    status: toText(uld.status, "Unknown"),
    alertType: toText(uld.alertType, "Unknown"),

    currentAirport: toText(uld.currentAirport, "Unknown"),
    currentCity: toText(uld.currentCity, "Unknown"),
    currentCountry: toText(uld.currentCountry, "Unknown"),
    originAirport: toText(uld.originAirport, "Unknown"),
    destinationAirport: toText(uld.destinationAirport, "Unknown"),

    flightNumber: toText(uld.flightNumber, "Unknown"),
    flightStatus: toText(uld.flightStatus, "Unknown"),
    aircraftType: toText(uld.aircraftType, "Unknown"),
    uldLoadStatus: toText(uld.uldLoadStatus, "Unknown"),
    uldLifecycleStatus: toText(uld.uldLifecycleStatus, "Unknown"),

    technologyLayer: toText(uld.technologyLayer, "Unknown"),
    zone: toText(uld.zone, "Unknown"),

    batteryPct: toNumber(uld.batteryPct, 100),
    dwellTimeHrs: toNumber(uld.dwellTimeHrs, 0),
    timeSinceLastSignalHrs: toNumber(uld.timeSinceLastSignalHrs, 0),
    routeDeviationScore: toNumber(uld.routeDeviationScore, 0),
    nbFailCount: toNumber(uld.nbFailCount, 0),
    shockEvents: toNumber(uld.shockEvents, 0),
    temperatureC: toNumber(uld.temperatureC, 22),
    ifRiskScore: toNumber(uld.ifRiskScore, 0),

    satelliteTriggered: toNumber(uld.satelliteTriggered, 0),
    oneRecordSynced: toNumber(uld.oneRecordSynced, 0),

    criticalReasons: Array.isArray(uld.criticalReasons)
      ? uld.criticalReasons
      : [],

    earlyWarningReasons: Array.isArray(uld.earlyWarningReasons)
      ? uld.earlyWarningReasons
      : [],

    reuseRecommendation: toText(
      uld.reuseRecommendation,
      "No reuse recommendation available."
    ),

    timestamp: toText(uld.timestamp, ""),
  };
}

function buildCheckedItems(uld) {
  return [
    "ULD status checked",
    "Battery condition checked",
    "Dwell time checked",
    "Visibility gap checked",
    "Route deviation checked",
    "NB-IoT failure count checked",
    "Shock event history checked",
    "Temperature condition checked",
    "Technology layer checked",
    "Airport and flight context checked",
    "Critical and early-warning reasons checked",
    "Reuse recommendation checked",
  ];
}

function buildRiskReasons(uld) {
  const reasons = [];

  if (uld.status === "Critical") {
    reasons.push("ULD is currently classified as a critical review case.");
  }

  if (uld.status === "Operational Warning") {
    reasons.push("ULD is currently classified as an operational warning case.");
  }

  if (uld.batteryPct <= 22) {
    reasons.push(`Battery level is low (${uld.batteryPct}%).`);
  }

  if (uld.dwellTimeHrs >= 82) {
    reasons.push(`Dwell time is high (${uld.dwellTimeHrs} hours).`);
  }

  if (uld.timeSinceLastSignalHrs >= 115) {
    reasons.push(
      `Visibility gap is long (${uld.timeSinceLastSignalHrs} hours since last signal).`
    );
  }

  if (uld.routeDeviationScore >= 0.6) {
    reasons.push(`Route deviation score is high (${uld.routeDeviationScore}).`);
  }

  if (uld.nbFailCount >= 2) {
    reasons.push(`NB-IoT failure count is high (${uld.nbFailCount}).`);
  }

  if (uld.shockEvents >= 3) {
    reasons.push(`Shock event count is high (${uld.shockEvents}).`);
  }

  if (uld.temperatureC >= 31 || uld.temperatureC <= -2) {
    reasons.push(`Temperature condition requires review (${uld.temperatureC}°C).`);
  }

  if (uld.satelliteTriggered === 1) {
    reasons.push("Satellite fallback was triggered for this ULD.");
  }

  if (uld.criticalReasons.length > 0) {
    reasons.push(...uld.criticalReasons.map((r) => `Critical rule: ${r}`));
  }

  if (uld.earlyWarningReasons.length > 0) {
    reasons.push(...uld.earlyWarningReasons.map((r) => `Early warning rule: ${r}`));
  }

  if (reasons.length === 0) {
    reasons.push(
      "No severe risk factor was detected, but operator review may still be required."
    );
  }

  return reasons;
}

function calculatePriority(uld, riskReasons) {
  if (
    uld.status === "Critical" ||
    uld.batteryPct <= 22 ||
    uld.timeSinceLastSignalHrs >= 115 ||
    uld.routeDeviationScore >= 0.6 ||
    uld.nbFailCount >= 2 ||
    uld.satelliteTriggered === 1
  ) {
    return "URGENT";
  }

  if (
    uld.status === "Operational Warning" ||
    uld.dwellTimeHrs >= 55 ||
    uld.timeSinceLastSignalHrs >= 85 ||
    uld.routeDeviationScore >= 0.38 ||
    riskReasons.length > 1
  ) {
    return "REVIEW";
  }

  return "NORMAL";
}

function calculateConfidence(uld) {
  let riskFactorCount = 0;

  if (uld.batteryPct <= 22) riskFactorCount += 1;
  if (uld.dwellTimeHrs >= 82) riskFactorCount += 1;
  if (uld.timeSinceLastSignalHrs >= 115) riskFactorCount += 1;
  if (uld.routeDeviationScore >= 0.6) riskFactorCount += 1;
  if (uld.nbFailCount >= 2) riskFactorCount += 1;
  if (uld.shockEvents >= 3) riskFactorCount += 1;
  if (uld.temperatureC >= 31 || uld.temperatureC <= -2) riskFactorCount += 1;
  if (uld.status === "Critical") riskFactorCount += 1;
  if (uld.criticalReasons.length > 0) riskFactorCount += 1;

  if (riskFactorCount >= 3) return "HIGH";
  if (riskFactorCount >= 1) return "MEDIUM";
  return "LOW";
}

function buildFallbackActions(uld, priority) {
  const actions = [];

  if (uld.batteryPct <= 22) {
    actions.push(
      "Inspect tracker battery and replace or recharge the device if required."
    );
  }

  if (uld.timeSinceLastSignalHrs >= 115) {
    actions.push(
      "Verify the last known airport and handling area with ground staff."
    );
  }

  if (uld.routeDeviationScore >= 0.6) {
    actions.push(
      "Confirm flight assignment, route, and destination airport against the operational plan."
    );
  }

  if (uld.nbFailCount >= 2 || uld.satelliteTriggered === 1) {
    actions.push("Review NB-IoT and Iridium fallback connectivity logs.");
  }

  if (uld.dwellTimeHrs >= 82) {
    actions.push(
      "Check why the ULD has remained at the location for an extended time."
    );
  }

  if (uld.shockEvents >= 3) {
    actions.push("Perform physical inspection before reuse.");
  }

  if (uld.temperatureC >= 31 || uld.temperatureC <= -2) {
    actions.push("Check environmental exposure and cargo handling conditions.");
  }

  if (actions.length === 0) {
    actions.push("Continue monitoring and keep the ULD under operator review.");
  }

  if (priority === "URGENT") {
    actions.push(
      "Escalate to supervisor if manual verification cannot recover the ULD."
    );
  }

  return actions;
}

function chooseFinalHumanAction(uld, priority) {
  if (priority === "URGENT") return "Manual Recovery Review";
  if (uld.routeDeviationScore >= 0.6) return "Route Verification";
  if (uld.nbFailCount >= 2 || uld.satelliteTriggered === 1) {
    return "Connectivity Review";
  }
  if (uld.shockEvents >= 3) return "Physical Inspection";
  if (uld.temperatureC >= 31 || uld.temperatureC <= -2) {
    return "Environmental Review";
  }
  if (priority === "REVIEW") return "Operator Review";
  return "Continue Monitoring";
}

function buildDeterministicReport(uld, forecastContext = null, source = "fallback") {
  const checkedItems = buildCheckedItems(uld);
  const riskReasons = buildRiskReasons(uld);
  const priority = calculatePriority(uld, riskReasons);
  const confidence = calculateConfidence(uld);
  const recommendedActions = buildFallbackActions(uld, priority);
  const finalHumanAction = chooseFinalHumanAction(uld, priority);

  const forecastSentence = forecastContext
    ? ` Forecast context for ${forecastContext.airport}: ${forecastContext.forecastRisk}, predicted shortage ${forecastContext.predictedShortage}, reusable supply ${forecastContext.projectedReusableSupply}.`
    : "";

  return {
    agentStatus: "COMPLETED",
    provider: source,
    model: source === "gemini" ? DEFAULT_MODEL : "deterministic-fallback",
    priority,
    confidence,
    caseSummary: `${uld.id} requires ${priority.toLowerCase()} operator attention. Current status is ${uld.status}, technology layer is ${uld.technologyLayer}, current airport is ${uld.currentAirport}, and destination is ${uld.destinationAirport}.${forecastSentence}`,
    checkedItems,
    riskReasons,
    operationalContext: [
      `Current airport: ${uld.currentAirport} (${uld.currentCity}, ${uld.currentCountry})`,
      `Route: ${uld.originAirport} -> ${uld.destinationAirport}`,
      `Flight: ${uld.flightNumber} (${uld.flightStatus})`,
      `Technology layer: ${uld.technologyLayer}`,
      `ULD load status: ${uld.uldLoadStatus}`,
      `Lifecycle status: ${uld.uldLifecycleStatus}`,
      `Reuse recommendation: ${uld.reuseRecommendation}`,
    ],
    recommendedActions,
    finalHumanAction,
    humanApprovalRequired: true,
    generatedAt: new Date().toISOString(),
  };
}

function safeJsonParse(text) {
  if (!text || typeof text !== "string") return null;

  let cleaned = text.trim();

  cleaned = cleaned
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```$/i, "")
    .trim();

  const firstBrace = cleaned.indexOf("{");
  const lastBrace = cleaned.lastIndexOf("}");

  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
    cleaned = cleaned.slice(firstBrace, lastBrace + 1);
  }

  try {
    return JSON.parse(cleaned);
  } catch (error) {
    return null;
  }
}

function sanitizeGeminiReport(geminiReport, fallbackReport) {
  if (!geminiReport || typeof geminiReport !== "object") {
    return fallbackReport;
  }

  return {
    ...fallbackReport,
    agentStatus: "COMPLETED",
    provider: "gemini",
    model: DEFAULT_MODEL,

    priority: geminiReport.priority || fallbackReport.priority,
    confidence: geminiReport.confidence || fallbackReport.confidence,
    caseSummary: geminiReport.caseSummary || fallbackReport.caseSummary,

    checkedItems: Array.isArray(geminiReport.checkedItems)
      ? geminiReport.checkedItems
      : fallbackReport.checkedItems,

    riskReasons: Array.isArray(geminiReport.riskReasons)
      ? geminiReport.riskReasons
      : fallbackReport.riskReasons,

    operationalContext: Array.isArray(geminiReport.operationalContext)
      ? geminiReport.operationalContext
      : fallbackReport.operationalContext,

    recommendedActions: Array.isArray(geminiReport.recommendedActions)
      ? geminiReport.recommendedActions
      : fallbackReport.recommendedActions,

    finalHumanAction:
      geminiReport.finalHumanAction || fallbackReport.finalHumanAction,

    humanApprovalRequired: true,
    generatedAt: new Date().toISOString(),
  };
}

function buildGeminiPrompt(uld, deterministicReport, forecastContext) {
  return `
You are an AI agent for aviation ULD operations.

Analyze the provided ULD case using only the supplied data.
Do not invent missing information.
Do not claim real GPS tracking.
Do not make final operational decisions.
The final action must remain with the human operator.

Return ONLY valid JSON.
The response must start with { and end with }.
Do not use markdown.
Do not add text outside JSON.
Keep every array to maximum 5 items.
Keep every sentence short.

Required JSON schema:
{
  "agentStatus": "COMPLETED",
  "priority": "URGENT",
  "confidence": "HIGH",
  "caseSummary": "short summary",
  "checkedItems": ["item 1", "item 2", "item 3"],
  "riskReasons": ["reason 1", "reason 2", "reason 3"],
  "operationalContext": ["context 1", "context 2", "context 3"],
  "recommendedActions": ["action 1", "action 2", "action 3"],
  "finalHumanAction": "Manual Recovery Review",
  "humanApprovalRequired": true
}

ULD CASE DATA:
${JSON.stringify(uld, null, 2)}

BACKEND RULE-BASED ANALYSIS:
${JSON.stringify(
  {
    priority: deterministicReport.priority,
    confidence: deterministicReport.confidence,
    caseSummary: deterministicReport.caseSummary,
    checkedItems: deterministicReport.checkedItems.slice(0, 5),
    riskReasons: deterministicReport.riskReasons.slice(0, 5),
    operationalContext: deterministicReport.operationalContext.slice(0, 5),
    recommendedActions: deterministicReport.recommendedActions.slice(0, 5),
    finalHumanAction: deterministicReport.finalHumanAction,
  },
  null,
  2
)}

AIRPORT FORECAST CONTEXT:
${JSON.stringify(forecastContext || {}, null, 2)}
`;
}

async function callGemini(uld, deterministicReport, forecastContext) {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    return buildDeterministicReport(
      uld,
      forecastContext,
      "fallback_no_gemini_key"
    );
  }

  const genAI = new GoogleGenerativeAI(apiKey);

  const model = genAI.getGenerativeModel({
    model: DEFAULT_MODEL,
    generationConfig: {
      temperature: 0.1,
      topP: 0.8,
      topK: 40,
      maxOutputTokens: 4096,
      responseMimeType: "application/json",
    },
  });

  const prompt = buildGeminiPrompt(uld, deterministicReport, forecastContext);

  const result = await model.generateContent(prompt);
  const responseText = result.response.text();

  const parsed = safeJsonParse(responseText);

  if (!parsed) {
    return {
      ...deterministicReport,
      provider: "gemini_unparsed_response",
      model: DEFAULT_MODEL,
      // Security control 4: raw model output is never returned to the client.
      generatedAt: new Date().toISOString(),
    };
  }

  return sanitizeGeminiReport(parsed, deterministicReport);
}

async function investigateUldCase(input = {}) {
  const ulds = await ensureDatasetLoaded();

  let selectedUld = null;

  if (input.id || input.recordId || input.identifier) {
    selectedUld = findUldByIdentifier(
      ulds,
      input.id || input.recordId || input.identifier
    );
  }

  if (!selectedUld && (input.uld || input.case || input.selectedUld)) {
    selectedUld = input.uld || input.case || input.selectedUld;
  }

  if (!selectedUld && input.id === undefined && input.recordId === undefined) {
    selectedUld = input;
  }

  if (!selectedUld || Object.keys(selectedUld).length === 0) {
    const error = new Error(
      "ULD case not found. Provide id, recordId, or selected ULD data."
    );
    error.statusCode = 404;
    throw error;
  }

  const normalizedUld = normalizeUldCase(selectedUld);

  const forecasts = getForecast(ulds);
  const forecastContext =
    forecasts.find((f) => f.airport === normalizedUld.destinationAirport) ||
    forecasts.find((f) => f.airport === normalizedUld.currentAirport) ||
    null;

  const deterministicReport = buildDeterministicReport(
    normalizedUld,
    forecastContext,
    "deterministic"
  );

  try {
    const llmReport = await callGemini(
      normalizedUld,
      deterministicReport,
      forecastContext
    );

    return {
      success: true,
      uld: normalizedUld,
      forecastContext,
      report: llmReport,
    };
  } catch (error) {
    // Security control 4: model error text is logged on the server only.
    console.error("Gemini investigation failed, using deterministic fallback:", error.message);
    return {
      success: true,
      uld: normalizedUld,
      forecastContext,
      report: {
        ...deterministicReport,
        provider: "fallback_after_gemini_error",
        model: "deterministic-fallback",
        generatedAt: new Date().toISOString(),
      },
    };
  }
}

async function getSystemSummaryReport() {
  const ulds = await ensureDatasetLoaded();
  const summary = getSummary(ulds);
  const forecasts = getForecast(ulds);

  const highShortageAirports = forecasts
    .filter((f) => f.forecastRisk === "High Shortage Risk")
    .slice(0, 5);

  const shortageWatchAirports = forecasts
    .filter((f) => f.forecastRisk === "Shortage Watch")
    .slice(0, 5);

  return {
    success: true,
    agentStatus: "COMPLETED",
    provider: "backend-summary",
    generatedAt: new Date().toISOString(),

    summary,

    aiAgentBrief: {
      title: "AI Agent System Brief",
      focus:
        "Prioritize critical review cases, missing visibility cases, and airports with predicted shortage risk.",

      checkedItems: [
        "Dataset summary checked",
        "Critical review cases checked",
        "Operational warning cases checked",
        "Technology layer distribution checked",
        "Airport forecast context checked",
      ],

      recommendedManagerFocus: [
        "Review critical ULD cases first.",
        "Check long visibility gaps and satellite fallback cases.",
        "Monitor shortage-risk airports before next-turn planning.",
        "Use human review for final recovery or escalation action.",
      ],

      highShortageAirports,
      shortageWatchAirports,
    },
  };
}

module.exports = {
  investigateUldCase,
  getSystemSummaryReport,
};