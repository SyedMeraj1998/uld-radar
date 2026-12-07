const { getPriorityQueue } = require("./aiAgentPriorityService");

function toNumber(value, fallback = 0) {
  const numberValue = Number(value);
  return Number.isFinite(numberValue) ? numberValue : fallback;
}

function toText(value, fallback = "Unknown") {
  if (value === undefined || value === null || value === "") return fallback;
  return String(value);
}

function getAirportForMission(caseItem) {
  return (
    toText(caseItem.currentAirport, "") ||
    toText(caseItem.destinationAirport, "") ||
    "UNKNOWN"
  );
}

function isHighShortageCase(caseItem) {
  return caseItem?.forecastContext?.forecastRisk === "High Shortage Risk";
}

function hasLongVisibilityGap(caseItem) {
  return toNumber(caseItem.timeSinceLastSignalHrs, 0) >= 115;
}

function hasRouteDeviation(caseItem) {
  return toNumber(caseItem.routeDeviationScore, 0) >= 0.6;
}

function hasConnectivityFallback(caseItem) {
  return (
    toNumber(caseItem.satelliteTriggered, 0) === 1 ||
    toText(caseItem.technologyLayer, "").toLowerCase().includes("iridium") ||
    (Array.isArray(caseItem.keyReasons) &&
      caseItem.keyReasons.some((reason) =>
        String(reason).toLowerCase().includes("satellite fallback")
      ))
  );
}

function hasLowBattery(caseItem) {
  return toNumber(caseItem.batteryPct, 100) <= 22;
}

function hasCriticalStatus(caseItem) {
  return toText(caseItem.status, "") === "Critical";
}

function hasOperationalWarning(caseItem) {
  return toText(caseItem.status, "") === "Operational Warning";
}

function hasPhysicalOrEnvironmentalRisk(caseItem) {
  const reasons = Array.isArray(caseItem.keyReasons) ? caseItem.keyReasons : [];

  return reasons.some((reason) => {
    const value = String(reason).toLowerCase();
    return (
      value.includes("shock") ||
      value.includes("temperature") ||
      value.includes("environment")
    );
  });
}

function createMissionTemplate({
  missionKey,
  missionTitle,
  missionType,
  airport,
  severity,
  recommendedHumanAction,
  whyImportant,
}) {
  return {
    missionKey,
    missionTitle,
    missionType,
    airport,
    severity,
    recommendedHumanAction,
    whyImportant,
    cases: [],
    caseCount: 0,
    highestRiskScore: 0,
    averageRiskScore: 0,
    urgentCases: 0,
    highReviewCases: 0,
    humanApprovalRequired: true,
  };
}

function addCaseToMission(missionMap, missionConfig, caseItem) {
  if (!missionMap.has(missionConfig.missionKey)) {
    missionMap.set(
      missionConfig.missionKey,
      createMissionTemplate(missionConfig)
    );
  }

  const mission = missionMap.get(missionConfig.missionKey);

  mission.cases.push(caseItem);
}

function buildMissionCandidates(priorityQueue) {
  const missionMap = new Map();

  priorityQueue.forEach((caseItem) => {
    const airport = getAirportForMission(caseItem);
    const destinationAirport = toText(caseItem.destinationAirport, "N/A");

    if (isHighShortageCase(caseItem)) {
      addCaseToMission(
        missionMap,
        {
          missionKey: `SHORTAGE_RECOVERY_${airport}`,
          missionTitle: `${airport} Reusable ULD Recovery Mission`,
          missionType: "Shortage Recovery",
          airport,
          severity: "URGENT",
          recommendedHumanAction:
            "Recover reusable ULDs and verify availability with station team.",
          whyImportant:
            "This airport is under high shortage risk, so recoverable ULDs should be prioritized for operational continuity.",
        },
        caseItem
      );
    }

    if (hasLongVisibilityGap(caseItem)) {
      addCaseToMission(
        missionMap,
        {
          missionKey: `VISIBILITY_RECOVERY_${airport}`,
          missionTitle: `${airport} Long Visibility Gap Verification`,
          missionType: "Visibility Recovery",
          airport,
          severity: "URGENT",
          recommendedHumanAction:
            "Verify last known location with station operator and warehouse handling team.",
          whyImportant:
            "Long visibility gaps increase the risk of ULD misplacement and delay recovery planning.",
        },
        caseItem
      );
    }

    if (hasRouteDeviation(caseItem)) {
      addCaseToMission(
        missionMap,
        {
          missionKey: `ROUTE_DEVIATION_${airport}_${destinationAirport}`,
          missionTitle: `${airport} → ${destinationAirport} Route Deviation Mission`,
          missionType: "Route Verification",
          airport,
          severity: "URGENT",
          recommendedHumanAction:
            "Confirm flight assignment, destination, and routing plan before next operational handoff.",
          whyImportant:
            "Route deviation can mislead scheduling, inventory planning, and downstream ULD availability.",
        },
        caseItem
      );
    }

    if (hasConnectivityFallback(caseItem)) {
      addCaseToMission(
        missionMap,
        {
          missionKey: `CONNECTIVITY_FALLBACK_${airport}`,
          missionTitle: `${airport} Connectivity Fallback Review`,
          missionType: "Connectivity Review",
          airport,
          severity: "HIGH REVIEW",
          recommendedHumanAction:
            "Review NB-IoT and Iridium fallback logs before deciding recovery action.",
          whyImportant:
            "Fallback connectivity indicates that normal visibility layers may be degraded or unavailable.",
        },
        caseItem
      );
    }

    if (hasLowBattery(caseItem)) {
      addCaseToMission(
        missionMap,
        {
          missionKey: `BATTERY_INSPECTION_${airport}`,
          missionTitle: `${airport} Tracker Battery Inspection Batch`,
          missionType: "Tracker Maintenance",
          airport,
          severity: "HIGH REVIEW",
          recommendedHumanAction:
            "Inspect tracker battery and replace or recharge device before reuse.",
          whyImportant:
            "Low battery can create future visibility gaps and reduce tracking reliability.",
        },
        caseItem
      );
    }

    if (hasPhysicalOrEnvironmentalRisk(caseItem)) {
      addCaseToMission(
        missionMap,
        {
          missionKey: `PHYSICAL_ENVIRONMENTAL_${airport}`,
          missionTitle: `${airport} Physical and Environmental Inspection`,
          missionType: "Physical Inspection",
          airport,
          severity: "HIGH REVIEW",
          recommendedHumanAction:
            "Inspect ULD condition and environmental exposure before reuse.",
          whyImportant:
            "Shock events and abnormal temperature conditions can affect ULD safety and reusability.",
        },
        caseItem
      );
    }

    if (hasCriticalStatus(caseItem)) {
      addCaseToMission(
        missionMap,
        {
          missionKey: `GENERAL_CRITICAL_RECOVERY_${airport}`,
          missionTitle: `${airport} Critical ULD Recovery Mission`,
          missionType: "Critical Recovery",
          airport,
          severity: "URGENT",
          recommendedHumanAction:
            "Review critical ULD cases and assign operator for recovery or escalation.",
          whyImportant:
            "Critical cases require structured human review to avoid operational delay and asset loss.",
        },
        caseItem
      );
    }

    if (hasOperationalWarning(caseItem)) {
      addCaseToMission(
        missionMap,
        {
          missionKey: `EARLY_WARNING_REVIEW_${airport}`,
          missionTitle: `${airport} Early Warning Review Mission`,
          missionType: "Early Warning Review",
          airport,
          severity: "WATCH",
          recommendedHumanAction:
            "Monitor warning cases and prevent them from becoming critical review cases.",
          whyImportant:
            "Early warning review supports proactive intervention before full critical escalation.",
        },
        caseItem
      );
    }
  });

  return Array.from(missionMap.values());
}

function finalizeMission(mission) {
  const sortedCases = [...mission.cases].sort(
    (a, b) => toNumber(b.riskScore, 0) - toNumber(a.riskScore, 0)
  );

  const riskScores = sortedCases.map((item) => toNumber(item.riskScore, 0));

  const highestRiskScore = riskScores.length > 0 ? Math.max(...riskScores) : 0;
  const averageRiskScore =
    riskScores.length > 0
      ? Math.round(
          riskScores.reduce((sum, value) => sum + value, 0) / riskScores.length
        )
      : 0;

  const urgentCases = sortedCases.filter(
    (item) => item.priority === "URGENT"
  ).length;

  const highReviewCases = sortedCases.filter(
    (item) => item.priority === "HIGH REVIEW"
  ).length;

  const missionScore =
    highestRiskScore * 0.55 +
    averageRiskScore * 0.25 +
    Math.min(sortedCases.length, 50) * 0.2;

  return {
    ...mission,
    cases: sortedCases.slice(0, 20),
    caseCount: sortedCases.length,
    highestRiskScore,
    averageRiskScore,
    urgentCases,
    highReviewCases,
    missionScore: Math.round(missionScore),
    topCaseIds: sortedCases.slice(0, 5).map((item) => item.id),
  };
}

function buildMissionSummary(missionQueue, priorityResult) {
  const urgentMissions = missionQueue.filter(
    (mission) => mission.severity === "URGENT"
  ).length;

  const highReviewMissions = missionQueue.filter(
    (mission) => mission.severity === "HIGH REVIEW"
  ).length;

  const watchMissions = missionQueue.filter(
    (mission) => mission.severity === "WATCH"
  ).length;

  const totalCasesInsideMissions = missionQueue.reduce(
    (sum, mission) => sum + mission.caseCount,
    0
  );

  return {
    scannedDatasetSize: priorityResult.scannedDatasetSize,
    activeExceptionCases: priorityResult.activeExceptionCases,
    totalMissions: missionQueue.length,
    urgentMissions,
    highReviewMissions,
    watchMissions,
    totalCasesInsideMissions,
    humanApprovalPending: priorityResult.queueSummary?.humanApprovalPending || 0,
  };
}

function buildMissionManagerBrief(missionQueue, missionSummary) {
  const topMissions = missionQueue.slice(0, 5);

  const recommendedFocus = [];

  if (missionSummary.urgentMissions > 0) {
    recommendedFocus.push("Start with urgent recovery missions before routine review.");
  }

  if (
    topMissions.some((mission) => mission.missionType === "Shortage Recovery")
  ) {
    recommendedFocus.push(
      "Prioritize recoverable ULDs at airports with high shortage risk."
    );
  }

  if (
    topMissions.some((mission) => mission.missionType === "Visibility Recovery")
  ) {
    recommendedFocus.push(
      "Assign station operators to verify long visibility-gap cases."
    );
  }

  if (
    topMissions.some((mission) => mission.missionType === "Connectivity Review")
  ) {
    recommendedFocus.push(
      "Review connectivity fallback missions and confirm NB-IoT/Iridium logs."
    );
  }

  if (
    topMissions.some((mission) => mission.missionType === "Route Verification")
  ) {
    recommendedFocus.push(
      "Confirm flight assignment and routing for deviation missions."
    );
  }

  if (recommendedFocus.length === 0) {
    recommendedFocus.push("Continue monitoring warning missions and daily ULD availability.");
  }

  return {
    title: "AI Agent Mission Manager Brief",
    summary:
      "The AI Agent scanned active ULD exception cases, grouped them into operational missions, ranked mission urgency, and prepared action packages for human approval.",
    recommendedFocus,
    topMissions: topMissions.map((mission) => ({
      missionTitle: mission.missionTitle,
      missionType: mission.missionType,
      airport: mission.airport,
      severity: mission.severity,
      missionScore: mission.missionScore,
      caseCount: mission.caseCount,
      recommendedHumanAction: mission.recommendedHumanAction,
    })),
    humanInLoopNote:
      "The AI Agent prepares mission priorities and action packages. Final recovery, verification, or escalation remains human-approved.",
  };
}

async function getMissionQueue(options = {}) {
  const limit = Number(options.limit) || 20;
  const priorityLimit = Number(options.priorityLimit) || 1000;

  const priorityResult = await getPriorityQueue({
    limit: priorityLimit,
  });

  const priorityQueue = Array.isArray(priorityResult.priorityQueue)
    ? priorityResult.priorityQueue
    : [];

  const missions = buildMissionCandidates(priorityQueue)
    .map(finalizeMission)
    .filter((mission) => mission.caseCount > 0)
    .sort((a, b) => b.missionScore - a.missionScore)
    .map((mission, index) => ({
      ...mission,
      rank: index + 1,
    }));

  const missionQueue = missions.slice(0, limit);
  const missionSummary = buildMissionSummary(missionQueue, priorityResult);
  const managerBrief = buildMissionManagerBrief(missionQueue, missionSummary);

  return {
    success: true,
    agentStatus: "COMPLETED",
    provider: "backend-mission-builder",
    generatedAt: new Date().toISOString(),
    missionSummary,
    managerBrief,
    missionQueue,
    sourcePrioritySummary: priorityResult.queueSummary,
  };
}

module.exports = {
  getMissionQueue,
};