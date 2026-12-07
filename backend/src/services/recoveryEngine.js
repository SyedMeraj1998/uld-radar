// backend/src/services/recoveryEngine.js

const { loadDataset, getCachedULDs } = require("./datasetService");

const visualStages = [
  { key: "dataset", number: 1, title: "Dataset Record Found", layer: "Dataset", icon: "DB" },
  { key: "context", number: 2, title: "ULD Context Built", layer: "Context", icon: "CTX" },
  { key: "diagnosis", number: 3, title: "Incident Diagnosed", layer: "Rules", icon: "!" },
  { key: "rfid", number: 4, title: "RFID Checkpoint", layer: "RFID", icon: "RFID" },
  { key: "ble", number: 5, title: "BLE Indoor Recovery", layer: "BLE", icon: "BLE" },
  { key: "nbiot", number: 6, title: "NB-IoT Outdoor Tracking", layer: "NB-IoT", icon: "NB" },
  { key: "iridium", number: 7, title: "Iridium Fallback", layer: "Iridium", icon: "SAT" },
  { key: "human", number: 8, title: "Human Review", layer: "Manager", icon: "HUM" },
  { key: "recovery", number: 9, title: "Recovery Confirmed", layer: "Outcome", icon: "OK" },
];

const recoveryScenarioPackets = [
  {
    id: "M1",
    title: "Monitoring Only / No Recovery Required",
    category: "Monitoring",
    stage: "Operational Monitoring",
    affectedLayer: "Rule Engine",
    defaultStatus: "No Recovery Required",
    recommendedTechnology: "Continue Monitoring",
    trigger: {
      failureType: "NO_CRITICAL_RECOVERY_REQUIRED",
      description: "ULD exists in the dataset but does not require active recovery.",
    },
    likelyCauses: [
      "ULD is visible or recently updated",
      "Battery is healthy",
      "Signal gap is below critical threshold",
      "No major route deviation detected",
    ],
    managerAction:
      "Continue monitoring. Start recovery only if warning or critical thresholds are crossed.",
    thesisSafeClaim:
      "Normal ULDs are separated from active recovery cases.",
  },
  {
    id: "G1",
    title: "RFID Checkpoint Read Failure",
    category: "RFID Recovery",
    stage: "Origin Gate / Checkpoint",
    affectedLayer: "RFID",
    defaultStatus: "Pending Manager Confirmation",
    recommendedTechnology: "On-Metal RFID + Handheld Verification",
    trigger: {
      failureType: "RFID_SCAN_FAILED",
      description: "RFID checkpoint scan is missing or failed.",
    },
    likelyCauses: [
      "Reader angle issue",
      "Fast ULD movement",
      "Temporary reader delay",
      "Backend event synchronization delay",
    ],
    managerAction:
      "Hold the ULD at checkpoint and verify using re-scan, handheld RFID, or manual confirmation.",
    thesisSafeClaim:
      "RFID failure is handled at the same checkpoint before layer transition.",
  },
  {
    id: "G2",
    title: "RFID Reader Completely Down",
    category: "RFID Recovery",
    stage: "Origin Gate / Checkpoint",
    affectedLayer: "RFID",
    defaultStatus: "Under Investigation",
    recommendedTechnology: "Backup Reader + Handheld RFID",
    trigger: {
      failureType: "RFID_READER_DOWN",
      description: "RFID reader is unavailable or offline.",
    },
    likelyCauses: [
      "Reader hardware failure",
      "Network issue",
      "Power issue",
      "Reader service unavailable",
    ],
    managerAction:
      "Use backup reader or handheld RFID and create a human-confirmed checkpoint record.",
    thesisSafeClaim:
      "Infrastructure failure is recovered through backup scanning or human confirmation.",
  },
  {
    id: "W1",
    title: "BLE Weak Signal in Warehouse",
    category: "BLE Indoor Recovery",
    stage: "Origin Warehouse",
    affectedLayer: "BLE",
    defaultStatus: "Under Investigation",
    recommendedTechnology: "BLE Zone Search",
    trigger: {
      failureType: "BLE_WEAK_SIGNAL",
      description: "ULD is in warehouse but BLE signal is weak or intermittent.",
    },
    likelyCauses: [
      "Metal shelving obstruction",
      "Beacon coverage gap",
      "Signal shadow area",
      "Low BLE signal strength",
    ],
    managerAction:
      "Run BLE zone search and assign warehouse staff to inspect the estimated zone.",
    thesisSafeClaim:
      "BLE provides zone-level recovery support, not guaranteed exact positioning.",
  },
  {
    id: "W2",
    title: "BLE Completely Lost Inside Warehouse",
    category: "BLE Indoor Recovery",
    stage: "Origin Warehouse",
    affectedLayer: "BLE",
    defaultStatus: "Under Investigation",
    recommendedTechnology: "BLE Beacon Sweep + Physical Zone Search",
    trigger: {
      failureType: "BLE_SIGNAL_LOST",
      description: "ULD was inside warehouse but BLE visibility is lost.",
    },
    likelyCauses: [
      "BLE dead zone",
      "Beacon outage",
      "ULD behind obstruction",
      "BLE tag device issue",
    ],
    managerAction:
      "Search the last confirmed warehouse zone before assuming stage transition.",
    thesisSafeClaim:
      "Same-stage warehouse recovery is attempted before next-layer transition.",
  },
  {
    id: "W3",
    title: "ULD Stuck in Warehouse 72h+",
    category: "Warehouse Operational Recovery",
    stage: "Origin Warehouse",
    affectedLayer: "BLE / Rule Engine",
    defaultStatus: "Under Investigation",
    recommendedTechnology: "Rule Engine + Manager Review",
    trigger: {
      failureType: "WAREHOUSE_DWELL_EXCEEDED",
      description: "ULD remains inside warehouse beyond dwell-time threshold.",
    },
    likelyCauses: [
      "Loading oversight",
      "Customs hold",
      "Warehouse congestion",
      "No flight assignment",
    ],
    managerAction:
      "Verify why the ULD is stuck and approve movement, hold, reassignment, or escalation.",
    thesisSafeClaim:
      "Operational black-hole conditions are separated from pure signal loss.",
  },
  {
    id: "H1",
    title: "BLE to NB-IoT Handover Delayed",
    category: "Layer Handover Recovery",
    stage: "Warehouse Exit / Transition",
    affectedLayer: "BLE to NB-IoT",
    defaultStatus: "Under Investigation",
    recommendedTechnology: "Transition Evidence Check",
    trigger: {
      failureType: "HANDOVER_DELAYED",
      description: "BLE ended near warehouse exit but NB-IoT has not connected yet.",
    },
    likelyCauses: [
      "Transition boundary zone",
      "NB-IoT wake-up delay",
      "Temporary outdoor network delay",
      "Exit event not synchronized",
    ],
    managerAction:
      "Verify physical movement and approve whether the ULD remains in warehouse or moves to apron.",
    thesisSafeClaim:
      "Layer handover delay requires evidence before stage correction.",
  },
  {
    id: "H2",
    title: "RFID Exit Missing but NB-IoT Confirms Outdoor Movement",
    category: "Layer Handover Recovery",
    stage: "Warehouse Exit",
    affectedLayer: "RFID to NB-IoT",
    defaultStatus: "Stage Corrected",
    recommendedTechnology: "NB-IoT Outdoor Evidence",
    trigger: {
      failureType: "RFID_EXIT_MISSING_NBIOT_ACTIVE",
      description: "RFID exit is missing but NB-IoT confirms outdoor movement.",
    },
    likelyCauses: [
      "Exit RFID reader missed scan",
      "Exit reader outage",
      "Reader sync delay",
      "Fast ULD movement",
    ],
    managerAction:
      "Review NB-IoT outdoor evidence and approve warehouse-to-apron stage correction.",
    thesisSafeClaim:
      "Stage transition is allowed only when next-layer evidence confirms movement.",
  },
  {
    id: "N1",
    title: "NB-IoT Update Delayed on Apron/Ramp",
    category: "NB-IoT Outdoor Recovery",
    stage: "Apron / Ramp",
    affectedLayer: "NB-IoT",
    defaultStatus: "Warning",
    recommendedTechnology: "NB-IoT Retry + Signal Gap Evaluation",
    trigger: {
      failureType: "NBIOT_UPDATE_DELAYED",
      description: "ULD is outside but NB-IoT update is delayed.",
    },
    likelyCauses: [
      "Network congestion",
      "Wake interval delay",
      "Signal obstruction",
      "Battery affecting reporting interval",
    ],
    managerAction:
      "Monitor NB-IoT retry and approve Iridium fallback if delay continues.",
    thesisSafeClaim:
      "NB-IoT delay is treated as warning before satellite fallback.",
  },
  {
    id: "N2",
    title: "NB-IoT No LTE Coverage",
    category: "NB-IoT Outdoor Recovery",
    stage: "Remote Airport / Outdoor",
    affectedLayer: "NB-IoT",
    defaultStatus: "Pending Manager Confirmation",
    recommendedTechnology: "Iridium Satellite Fallback",
    trigger: {
      failureType: "NBIOT_NO_LTE_COVERAGE",
      description: "NB-IoT cannot attach to terrestrial LTE/NB-IoT network.",
    },
    likelyCauses: [
      "Remote airport coverage gap",
      "No terrestrial network",
      "Network unavailable",
      "ULD outside NB-IoT coverage area",
    ],
    managerAction:
      "Activate Iridium fallback and review satellite recovery message.",
    thesisSafeClaim:
      "Iridium is communication fallback when terrestrial coverage is unavailable.",
  },
  {
    id: "I1",
    title: "Emergency Cargo Triggers Early Iridium Fallback",
    category: "Satellite Priority Recovery",
    stage: "Apron / Remote / In Transit",
    affectedLayer: "NB-IoT / Iridium",
    defaultStatus: "Priority Monitoring",
    recommendedTechnology: "Priority Iridium Fallback",
    trigger: {
      failureType: "HIGH_PRIORITY_CARGO_UNSTABLE_VISIBILITY",
      description: "Priority cargo has unstable visibility, so Iridium fallback is triggered early.",
    },
    likelyCauses: [
      "Medical cargo priority",
      "Defense cargo priority",
      "High-value cargo policy",
      "Unstable terrestrial visibility",
    ],
    managerAction:
      "Confirm cargo priority and approve early satellite fallback monitoring.",
    thesisSafeClaim:
      "Priority cargo can trigger early fallback when delayed visibility is unacceptable.",
  },
  {
    id: "T2",
    title: "Wrong Destination / Misrouting",
    category: "Transit and Route Recovery",
    stage: "In Transit / Route Control",
    affectedLayer: "Rule Engine",
    defaultStatus: "Under Investigation",
    recommendedTechnology: "Route Correction Mission",
    trigger: {
      failureType: "ROUTE_MISMATCH",
      description: "Destination or actual route does not match expected route.",
    },
    likelyCauses: [
      "Manifest error",
      "Wrong loading",
      "Route assignment mismatch",
      "ULD sent to wrong airport",
    ],
    managerAction:
      "Review route mismatch and approve route correction or escalation.",
    thesisSafeClaim:
      "Misrouting recovery is operational correction support, not automatic physical rerouting.",
  },
  {
    id: "C1",
    title: "All Layers Failed / Complete Visibility Blackout",
    category: "Critical Failure Recovery",
    stage: "Unknown / Critical",
    affectedLayer: "All Layers",
    defaultStatus: "Escalated",
    recommendedTechnology: "Critical Mission + Human Physical Search",
    trigger: {
      failureType: "COMPLETE_VISIBILITY_BLACKOUT",
      description: "RFID, BLE, NB-IoT, and Iridium are unavailable or no reliable event exists.",
    },
    likelyCauses: [
      "Multiple layer failure",
      "Device battery dead",
      "Physical damage",
      "ULD moved without scanning",
      "No reliable last-stage update",
    ],
    managerAction:
      "Start physical recovery search using last known event, route history, and flight assignment.",
    thesisSafeClaim:
      "Complete blackout is handled through escalation and human physical search.",
  },
];

function asNumber(value, fallback = 0) {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

function asText(value, fallback = "Unknown") {
  if (value === undefined || value === null || value === "") return fallback;
  return String(value).trim();
}

function normalizeId(value) {
  return String(value || "").trim().toUpperCase();
}

function isHighPriorityCargo(priority) {
  const value = String(priority || "").toLowerCase();

  return (
    value.includes("medical") ||
    value.includes("defense") ||
    value.includes("emergency") ||
    value.includes("high value") ||
    value.includes("high-value")
  );
}

async function ensureRecoveryDatasetLoaded() {
  let ulds = getCachedULDs();

  if (!Array.isArray(ulds) || ulds.length === 0) {
    ulds = await loadDataset();
  }

  return ulds;
}

function getScenarioConfidence(scenarioId) {
  const id = String(scenarioId || "").toUpperCase();

  if (id === "M1") return "High";
  if (id === "C1") return "Low";
  if (id === "W1" || id === "N1") return "Medium to High";
  if (id === "N2" || id === "I1") return "High for visibility recovery";

  return "Medium";
}

function getRecoveryScenarios() {
  return recoveryScenarioPackets.map((packet) => ({
    id: packet.id,
    title: packet.title,
    category: packet.category,
    stage: packet.stage,
    affectedLayer: packet.affectedLayer,
    confidence: getScenarioConfidence(packet.id),
    defaultStatus: packet.defaultStatus,
  }));
}

function getRecoveryScenarioById(scenarioId) {
  return recoveryScenarioPackets.find(
    (packet) => packet.id.toLowerCase() === String(scenarioId).toLowerCase()
  );
}

function inferOperationalStage(uld) {
  const zone = asText(uld.zone, "").toUpperCase();
  const layer = asText(uld.technologyLayer, "").toUpperCase();
  const flightStatus = asText(uld.flightStatus, "").toUpperCase();
  const noSignal = asNumber(uld.timeSinceLastSignalHrs, 0);

  if (noSignal >= 168) return "Unknown / Critical";
  if (flightStatus.includes("ARRIVED")) return "Destination Gate / Warehouse";
  if (zone.includes("TRANSIT") || flightStatus.includes("IN TRANSIT")) return "In Transit / Route Control";
  if (zone.includes("REMOTE") || layer.includes("IRIDIUM")) return "Remote / Satellite Fallback";
  if (zone.includes("APRON") || zone.includes("OUTDOOR") || layer.includes("NB")) return "Apron / Ramp";
  if (zone.includes("WAREHOUSE") || zone.includes("INDOOR") || layer.includes("BLE")) return "Origin Warehouse";
  if (zone.includes("GATE") || layer.includes("RFID")) return "Origin Gate / Checkpoint";

  return "Operational Monitoring";
}

function buildUldRecoveryContext(uld, cargoPriority = "Normal") {
  return {
    uldId: uld.id,
    recordId: uld.recordId,
    timestamp: uld.timestamp,

    currentStage: inferOperationalStage(uld),
    currentAirport: uld.currentAirport,
    currentCity: uld.currentCity,
    currentCountry: uld.currentCountry,

    originAirport: uld.originAirport,
    destinationAirport: uld.destinationAirport,
    zone: uld.zone,
    technologyLayer: uld.technologyLayer,

    status: uld.status,
    alertType: uld.alertType,
    criticalReasons: uld.criticalReasons || [],
    earlyWarningReasons: uld.earlyWarningReasons || [],

    batteryPct: asNumber(uld.batteryPct, 0),
    dwellTimeHrs: asNumber(uld.dwellTimeHrs, 0),
    timeSinceLastSignalHrs: asNumber(uld.timeSinceLastSignalHrs, 0),
    routeDeviationScore: asNumber(uld.routeDeviationScore, 0),
    nbFailCount: asNumber(uld.nbFailCount, 0),
    shockEvents: asNumber(uld.shockEvents, 0),
    temperatureC: asNumber(uld.temperatureC, 0),
    ifRiskScore: asNumber(uld.ifRiskScore, 0),

    satelliteTriggered: asNumber(uld.satelliteTriggered, 0),
    oneRecordSynced: asNumber(uld.oneRecordSynced, 0),

    flightNumber: uld.flightNumber,
    flightStatus: uld.flightStatus,
    uldLoadStatus: uld.uldLoadStatus,
    uldLifecycleStatus: uld.uldLifecycleStatus,

    isEmpty: Boolean(uld.isEmpty),
    isReusable: Boolean(uld.isReusable),

    latitude: uld.latitude,
    longitude: uld.longitude,
    locationSource: uld.locationSource,

    cargoPriority,
    highPriorityCargo: isHighPriorityCargo(cargoPriority),
  };
}

function makeDiagnosis({
  incidentType,
  severity,
  primaryScenarioId,
  secondaryScenarioId = null,
  confidence = "Medium",
  reasons = [],
}) {
  return {
    incidentType,
    severity,
    primaryScenarioId,
    secondaryScenarioId,
    confidence,
    reasons,
  };
}

function detectRecoveryScenarioFromUld(context) {
  const stage = asText(context.currentStage, "").toLowerCase();
  const layer = asText(context.technologyLayer, "").toLowerCase();
  const status = asText(context.status, "").toLowerCase();
  const zone = asText(context.zone, "").toLowerCase();

  const noSignal = asNumber(context.timeSinceLastSignalHrs, 0);
  const dwell = asNumber(context.dwellTimeHrs, 0);
  const routeDeviation = asNumber(context.routeDeviationScore, 0);
  const nbFail = asNumber(context.nbFailCount, 0);
  const satelliteTriggered = asNumber(context.satelliteTriggered, 0);

  if (noSignal >= 168) {
    return makeDiagnosis({
      incidentType: "Complete Visibility Blackout",
      severity: "Critical",
      primaryScenarioId: "C1",
      secondaryScenarioId: "N2",
      confidence: "Low",
      reasons: ["Signal gap is 168 hours or more.", "All-layer recovery escalation is required."],
    });
  }

  if (routeDeviation > 0.65) {
    return makeDiagnosis({
      incidentType: "Wrong Destination / Misrouting",
      severity: "Critical",
      primaryScenarioId: "T2",
      secondaryScenarioId: "C1",
      confidence: "Medium to High",
      reasons: ["Route deviation is above critical threshold.", "ULD may be misrouted."],
    });
  }

  if (context.highPriorityCargo && (noSignal >= 24 || nbFail >= 1)) {
    return makeDiagnosis({
      incidentType: "Priority Visibility Risk",
      severity: "Critical",
      primaryScenarioId: "I1",
      secondaryScenarioId: "N2",
      confidence: "High",
      reasons: ["Cargo priority is high.", "Visibility is unstable."],
    });
  }

  if ((stage.includes("warehouse") || layer.includes("ble")) && dwell >= 72) {
    return makeDiagnosis({
      incidentType: "Warehouse Dwell Delay",
      severity: "Critical",
      primaryScenarioId: "W3",
      secondaryScenarioId: "W2",
      confidence: "High",
      reasons: ["ULD is inside warehouse.", "Dwell time exceeds 72 hours."],
    });
  }

  if ((stage.includes("warehouse") || layer.includes("ble")) && noSignal >= 72) {
    return makeDiagnosis({
      incidentType: "BLE Indoor Visibility Loss",
      severity: status.includes("critical") ? "Critical" : "Warning",
      primaryScenarioId: "W2",
      secondaryScenarioId: "W1",
      confidence: "Medium",
      reasons: ["ULD is expected inside warehouse.", "BLE visibility is lost."],
    });
  }

  if ((stage.includes("warehouse") || layer.includes("ble")) && noSignal >= 24) {
    return makeDiagnosis({
      incidentType: "BLE Weak Signal",
      severity: "Warning",
      primaryScenarioId: "W1",
      secondaryScenarioId: "W2",
      confidence: "Medium to High",
      reasons: ["BLE visibility is weak or delayed.", "Warehouse zone recovery is recommended."],
    });
  }

  if ((stage.includes("apron") || layer.includes("nb")) && nbFail >= 3 && satelliteTriggered === 0) {
    return makeDiagnosis({
      incidentType: "NB-IoT No LTE / Outdoor Visibility Loss",
      severity: "Critical",
      primaryScenarioId: "N2",
      secondaryScenarioId: "C1",
      confidence: "High for visibility recovery",
      reasons: ["NB-IoT has repeated failures.", "Iridium fallback is recommended."],
    });
  }

  if ((stage.includes("apron") || layer.includes("nb")) && (nbFail >= 1 || noSignal >= 24)) {
    return makeDiagnosis({
      incidentType: "NB-IoT Outdoor Update Delay",
      severity: status.includes("critical") ? "Critical" : "Warning",
      primaryScenarioId: "N1",
      secondaryScenarioId: "N2",
      confidence: "Medium to High",
      reasons: ["NB-IoT update is delayed.", "Retry and signal-gap evaluation are needed."],
    });
  }

  if (layer.includes("rfid") || zone.includes("gate")) {
    return makeDiagnosis({
      incidentType: "RFID Checkpoint Recovery",
      severity: "Warning",
      primaryScenarioId: "G1",
      secondaryScenarioId: "G2",
      confidence: "High",
      reasons: ["ULD is at RFID/checkpoint stage.", "Checkpoint validation is required."],
    });
  }

  if (satelliteTriggered === 1 && noSignal < 168) {
    return makeDiagnosis({
      incidentType: "Satellite Fallback Monitoring",
      severity: "Warning",
      primaryScenarioId: "N2",
      secondaryScenarioId: "I1",
      confidence: "Medium to High",
      reasons: ["Satellite fallback is already triggered.", "Manager should review satellite message."],
    });
  }

  if (status.includes("critical")) {
    return makeDiagnosis({
      incidentType: "Critical ULD Recovery",
      severity: "Critical",
      primaryScenarioId: "C1",
      secondaryScenarioId: "N2",
      confidence: "Low to Medium",
      reasons: ["ULD is marked critical.", "Critical recovery mission is recommended."],
    });
  }

  return makeDiagnosis({
    incidentType: "Monitoring / No Critical Recovery Needed",
    severity: "Normal",
    primaryScenarioId: "M1",
    secondaryScenarioId: null,
    confidence: "High",
    reasons: [
      "ULD does not show critical failure.",
      "Battery, signal gap, dwell time, and route deviation are within monitoring range.",
      "Active recovery is not required unless future thresholds are exceeded.",
    ],
  });
}

function getVisualScenarioConfig(scenarioId) {
  const id = String(scenarioId || "").toUpperCase();

  if (id === "M1") {
    return {
      activeStageKey: "diagnosis",
      activeStageIndex: 2,
      completedKeys: ["dataset", "context", "diagnosis"],
      warningKeys: [],
      failedKeys: [],
      humanRequired: false,
      recoveryAllowed: false,
      visualMessage: "No active recovery is required. Continue monitoring.",
      nextAction: "Continue monitoring through the current tracking layer.",
    };
  }

  if (id === "G1" || id === "G2") {
    return {
      activeStageKey: "rfid",
      activeStageIndex: 3,
      completedKeys: ["dataset", "context", "diagnosis"],
      warningKeys: [],
      failedKeys: ["rfid"],
      humanRequired: true,
      recoveryAllowed: true,
      visualMessage: "RFID checkpoint validation failed.",
      nextAction: "Use re-scan, handheld RFID, or manual checkpoint verification.",
    };
  }

  if (id === "W1") {
    return {
      activeStageKey: "ble",
      activeStageIndex: 4,
      completedKeys: ["dataset", "context", "diagnosis", "rfid"],
      warningKeys: ["ble"],
      failedKeys: [],
      humanRequired: true,
      recoveryAllowed: true,
      visualMessage: "BLE signal is weak inside the warehouse.",
      nextAction: "Run BLE zone search and assign warehouse staff to inspect the estimated zone.",
    };
  }

  if (id === "W2") {
    return {
      activeStageKey: "ble",
      activeStageIndex: 4,
      completedKeys: ["dataset", "context", "diagnosis", "rfid"],
      warningKeys: [],
      failedKeys: ["ble"],
      humanRequired: true,
      recoveryAllowed: true,
      visualMessage: "BLE visibility is lost inside the warehouse.",
      nextAction: "Search the last confirmed BLE zone and verify physically.",
    };
  }

  if (id === "W3") {
    return {
      activeStageKey: "ble",
      activeStageIndex: 4,
      completedKeys: ["dataset", "context", "diagnosis", "rfid", "ble"],
      warningKeys: ["ble"],
      failedKeys: [],
      humanRequired: true,
      recoveryAllowed: true,
      visualMessage: "ULD is stuck in warehouse beyond dwell-time threshold.",
      nextAction: "Warehouse manager must approve release, hold, reassignment, or escalation.",
    };
  }

  if (id === "H1") {
    return {
      activeStageKey: "nbiot",
      activeStageIndex: 5,
      completedKeys: ["dataset", "context", "diagnosis", "rfid"],
      warningKeys: ["ble", "nbiot"],
      failedKeys: [],
      humanRequired: true,
      recoveryAllowed: true,
      visualMessage: "BLE to NB-IoT handover is delayed.",
      nextAction: "Verify warehouse exit evidence and start NB-IoT retry window.",
    };
  }

  if (id === "H2") {
    return {
      activeStageKey: "nbiot",
      activeStageIndex: 5,
      completedKeys: ["dataset", "context", "diagnosis", "ble", "nbiot"],
      warningKeys: [],
      failedKeys: ["rfid"],
      humanRequired: true,
      recoveryAllowed: true,
      visualMessage: "RFID exit is missing but NB-IoT confirms outdoor movement.",
      nextAction: "Manager should approve stage correction from warehouse to apron/ramp.",
    };
  }

  if (id === "N1") {
    return {
      activeStageKey: "nbiot",
      activeStageIndex: 5,
      completedKeys: ["dataset", "context", "diagnosis", "rfid", "ble"],
      warningKeys: ["nbiot"],
      failedKeys: [],
      humanRequired: true,
      recoveryAllowed: true,
      visualMessage: "NB-IoT update is delayed on apron/ramp.",
      nextAction: "Retry NB-IoT and approve Iridium fallback if delay continues.",
    };
  }

  if (id === "N2") {
    return {
      activeStageKey: "iridium",
      activeStageIndex: 6,
      completedKeys: ["dataset", "context", "diagnosis", "rfid", "ble"],
      warningKeys: [],
      failedKeys: ["nbiot"],
      humanRequired: true,
      recoveryAllowed: true,
      visualMessage: "NB-IoT failed because terrestrial coverage is unavailable.",
      nextAction: "Activate Iridium fallback and wait for manager confirmation.",
    };
  }

  if (id === "I1") {
    return {
      activeStageKey: "iridium",
      activeStageIndex: 6,
      completedKeys: ["dataset", "context", "diagnosis", "rfid", "ble"],
      warningKeys: ["nbiot"],
      failedKeys: [],
      humanRequired: true,
      recoveryAllowed: true,
      visualMessage: "High-priority cargo triggers early Iridium fallback.",
      nextAction: "Approve priority satellite monitoring.",
    };
  }

  if (id === "T2") {
    return {
      activeStageKey: "human",
      activeStageIndex: 7,
      completedKeys: ["dataset", "context", "diagnosis"],
      warningKeys: ["diagnosis"],
      failedKeys: [],
      humanRequired: true,
      recoveryAllowed: true,
      visualMessage: "Route mismatch requires operational correction.",
      nextAction: "Manager should approve route correction or escalation.",
    };
  }

  if (id === "C1") {
    return {
      activeStageKey: "human",
      activeStageIndex: 7,
      completedKeys: ["dataset", "context", "diagnosis"],
      warningKeys: [],
      failedKeys: ["rfid", "ble", "nbiot", "iridium"],
      humanRequired: true,
      recoveryAllowed: true,
      visualMessage: "All tracking layers failed. Human physical search is required.",
      nextAction: "Escalate to supervisor and start physical recovery search.",
    };
  }

  return {
    activeStageKey: "diagnosis",
    activeStageIndex: 2,
    completedKeys: ["dataset", "context", "diagnosis"],
    warningKeys: ["diagnosis"],
    failedKeys: [],
    humanRequired: true,
    recoveryAllowed: true,
    visualMessage: "Incident requires manager review.",
    nextAction: "Review recovery evidence and decide next action.",
  };
}

function buildVisualPlayback({ scenarioId, uldContext, recoveryPlan }) {
  const config = getVisualScenarioConfig(scenarioId);

  const stages = visualStages.map((stage) => {
    let status = "pending";

    if (config.completedKeys.includes(stage.key)) status = "completed";
    if (config.warningKeys.includes(stage.key)) status = "warning";
    if (config.failedKeys.includes(stage.key)) status = "failed";

    if (stage.key === config.activeStageKey && status === "pending") {
      status = "in_progress";
    }

    if (stage.key === "human" && config.humanRequired) {
      status = "human_required";
    }

    return { ...stage, status };
  });

  const compactTimeline = [
    {
      label: "Dataset Found",
      status: "completed",
      description: uldContext?.uldId
        ? `ULD ${uldContext.uldId} verified in dataset.`
        : "ULD input received.",
    },
    {
      label: "Context Built",
      status: "completed",
      description: "Operational context was created from ULD data.",
    },
    {
      label: "Incident Diagnosed",
      status: "completed",
      description: "Incident diagnosis completed.",
    },
    {
      label: visualStages[config.activeStageIndex]?.title || "Recovery Step",
      status: config.recoveryAllowed ? "in_progress" : "completed",
      description: config.visualMessage,
    },
    {
      label: "Next Action",
      status: config.humanRequired ? "human_required" : "pending",
      description: recoveryPlan?.managerAction || config.nextAction,
    },
  ];

  return {
    mode: "visual_recovery_playback",
    activeStageKey: config.activeStageKey,
    activeStageIndex: config.activeStageIndex,
    recoveryAllowed: config.recoveryAllowed,
    visualMessage: config.visualMessage,
    nextAction: config.nextAction,
    stages,
    compactTimeline,
  };
}

function buildDashboardFlowFromVisualPlayback(visualPlayback) {
  return (visualPlayback.stages || []).map((stage) => ({
    label: stage.title,
    status: stage.status,
  }));
}

function buildManagerActions() {
  return [
    {
      id: "confirm_recovery",
      label: "Confirm Recovery",
      resultStatus: "Recovered",
      description: "Manager confirms recovery after reviewing evidence.",
    },
    {
      id: "under_investigation",
      label: "Mark Under Investigation",
      resultStatus: "Under Investigation",
      description: "Manager keeps the case open for operational verification.",
    },
    {
      id: "escalate",
      label: "Escalate to Supervisor",
      resultStatus: "Escalated",
      description: "Manager escalates the case for supervisor-level action.",
    },
    {
      id: "physical_search",
      label: "Request Physical Search",
      resultStatus: "Physical Search Required",
      description: "Manager authorizes ground staff to physically search.",
    },
  ];
}

function analyzeRecoveryScenario(input = {}) {
  const { scenarioId, uldId, currentStage, cargoPriority } = input;

  if (!scenarioId) {
    return {
      success: false,
      message: "scenarioId is required.",
    };
  }

  const packet = getRecoveryScenarioById(scenarioId);

  if (!packet) {
    return {
      success: false,
      message: `Recovery scenario '${scenarioId}' was not found.`,
    };
  }

  const uldContext = {
    uldId: uldId || "ULD-DEMO-001",
    selectedStage: currentStage || packet.stage,
    currentStage: currentStage || packet.stage,
    cargoPriority: cargoPriority || "Normal",
  };

  const incidentDiagnosis = {
    incidentType: packet.trigger.failureType,
    severity: packet.id === "M1" ? "Normal" : "Scenario Playback",
    primaryScenarioId: packet.id,
    selectedScenarioId: packet.id,
    selectedBy: "manual_demo",
    confidence: getScenarioConfidence(packet.id),
    reasons: packet.likelyCauses,
  };

  const recoveryPlan = {
    recommendedTechnology: packet.recommendedTechnology,
    managerAction: packet.managerAction,
    humanDecisionPoint: {
      required: packet.id !== "M1",
      responsibleRole: packet.id === "M1" ? "Operations Monitor" : "Operations Manager",
      action: packet.managerAction,
    },
  };

  const visualPlayback = buildVisualPlayback({
    scenarioId: packet.id,
    uldContext,
    recoveryPlan,
  });

  return {
    success: true,
    mode: "manual_scenario_simulation",
    datasetMatched: false,
    generatedAt: new Date().toISOString(),

    uldContext,
    incidentDiagnosis,

    scenario: {
      id: packet.id,
      title: packet.title,
      category: packet.category,
      stage: packet.stage,
      affectedLayer: packet.affectedLayer,
      trigger: packet.trigger,
      likelyCauses: packet.likelyCauses,
    },

    recoveryPlan,

    confidence: {
      visibilityRecovery: getScenarioConfidence(packet.id),
      operationalRecovery: packet.id === "M1" ? "High" : "Medium",
      reason: packet.thesisSafeClaim,
    },

    dashboard: {
      flow: buildDashboardFlowFromVisualPlayback(visualPlayback),
      timeline: [
        {
          time: "T+0",
          event: `Recovery scenario started for ${uldContext.uldId}`,
          type: "start",
        },
        {
          time: "T+1",
          event: visualPlayback.visualMessage,
          type: "visual_playback",
        },
        {
          time: "T+2",
          event: recoveryPlan.managerAction,
          type: "manager_action",
        },
      ],
      defaultStatus: packet.defaultStatus,
      availableManagerActions: buildManagerActions(),
    },

    visualPlayback,
    thesisSafeClaim: packet.thesisSafeClaim,
  };
}

async function findUldForRecovery(uldId, cargoPriority = "Normal") {
  const normalizedSearchId = normalizeId(uldId);

  if (!normalizedSearchId) {
    return {
      success: false,
      found: false,
      message: "ULD ID is required.",
    };
  }

  const ulds = await ensureRecoveryDatasetLoaded();

  const matchedUld = ulds.find(
    (uld) => normalizeId(uld.id) === normalizedSearchId
  );

  if (!matchedUld) {
    return {
      success: true,
      found: false,
      datasetMatched: false,
      searchedUldId: normalizedSearchId,
      message:
        "ULD was not found in the 5,000-record synthetic dataset. Use a valid dataset ULD ID or run manual demo mode.",
    };
  }

  const uldContext = buildUldRecoveryContext(matchedUld, cargoPriority);
  const incidentDiagnosis = detectRecoveryScenarioFromUld(uldContext);
  const suggestedScenario = getRecoveryScenarioById(
    incidentDiagnosis.primaryScenarioId
  );

  const recoveryPlan = {
    recommendedTechnology: suggestedScenario?.recommendedTechnology || "Review Required",
    managerAction: suggestedScenario?.managerAction || "Review incident and decide recovery action.",
  };

  const visualPlayback = buildVisualPlayback({
    scenarioId: incidentDiagnosis.primaryScenarioId,
    uldContext,
    recoveryPlan,
  });

  return {
    success: true,
    found: true,
    datasetMatched: true,
    uldContext,
    incidentDiagnosis,
    suggestedScenario: suggestedScenario
      ? {
          id: suggestedScenario.id,
          title: suggestedScenario.title,
          category: suggestedScenario.category,
          stage: suggestedScenario.stage,
          affectedLayer: suggestedScenario.affectedLayer,
        }
      : null,
    visualPlayback,
  };
}

async function analyzeDatasetConnectedRecovery(input = {}) {
  const {
    uldId,
    scenarioId,
    cargoPriority = "Normal",
    allowScenarioOverride = true,
  } = input;

  const lookup = await findUldForRecovery(uldId, cargoPriority);

  if (!lookup.success || !lookup.found) {
    return {
      success: false,
      datasetMatched: false,
      message:
        lookup.message || "ULD was not found. Dataset-connected recovery cannot run.",
    };
  }

  const detectedScenarioId = lookup.incidentDiagnosis.primaryScenarioId;
  const finalScenarioId =
    allowScenarioOverride && scenarioId ? scenarioId : detectedScenarioId;

  const packet = getRecoveryScenarioById(finalScenarioId);

  if (!packet) {
    return {
      success: false,
      datasetMatched: true,
      message: `Recovery scenario '${finalScenarioId}' was not found.`,
    };
  }

  const isManagerOverride = finalScenarioId !== detectedScenarioId;

  const incidentDiagnosis = isManagerOverride
    ? {
        incidentType: packet.trigger.failureType,
        severity: "Scenario Playback",
        primaryScenarioId: detectedScenarioId,
        selectedScenarioId: finalScenarioId,
        secondaryScenarioId: lookup.incidentDiagnosis.secondaryScenarioId,
        selectedBy: "manager_override",
        confidence: getScenarioConfidence(packet.id),
        reasons: [
          `Manager selected ${finalScenarioId} scenario packet for visual recovery playback.`,
          ...packet.likelyCauses,
        ],
      }
    : {
        ...lookup.incidentDiagnosis,
        selectedScenarioId: finalScenarioId,
        selectedBy: "system_diagnosis",
      };

  const recoveryPlan = {
    recommendedTechnology: packet.recommendedTechnology,
    managerAction: packet.managerAction,
    humanDecisionPoint: {
      required: packet.id !== "M1",
      responsibleRole: packet.id === "M1" ? "Operations Monitor" : "Operations Manager",
      action: packet.managerAction,
    },
  };

  const visualPlayback = buildVisualPlayback({
    scenarioId: finalScenarioId,
    uldContext: lookup.uldContext,
    recoveryPlan,
  });

  return {
    success: true,
    mode: "dataset_connected_incident_recovery",
    datasetMatched: true,
    generatedAt: new Date().toISOString(),

    uldContext: lookup.uldContext,
    incidentDiagnosis,

    scenario: {
      id: packet.id,
      title: packet.title,
      category: packet.category,
      stage: packet.stage,
      affectedLayer: packet.affectedLayer,
      trigger: packet.trigger,
      likelyCauses: packet.likelyCauses,
    },

    recoveryPlan,

    confidence: {
      visibilityRecovery: getScenarioConfidence(packet.id),
      operationalRecovery: packet.id === "M1" ? "High" : "Medium",
      reason: packet.thesisSafeClaim,
    },

    dashboard: {
      flow: buildDashboardFlowFromVisualPlayback(visualPlayback),
      timeline: [
        {
          time: "T-2",
          event: `ULD ${lookup.uldContext.uldId} verified in synthetic dataset.`,
          type: "dataset",
        },
        {
          time: "T-1",
          event: `Incident diagnosed: ${lookup.incidentDiagnosis.incidentType}.`,
          type: "diagnosis",
        },
        {
          time: "T+0",
          event: visualPlayback.visualMessage,
          type: "visual_playback",
        },
        {
          time: "T+1",
          event: recoveryPlan.managerAction,
          type: "manager_action",
        },
      ],
      defaultStatus: packet.defaultStatus,
      availableManagerActions: buildManagerActions(),
    },

    visualPlayback,
    thesisSafeClaim: packet.thesisSafeClaim,
  };
}

async function getRecoveryUldOptions(options = {}) {
  const {
    status = "recovery",
    limit = 300,
    cargoPriority = "Normal",
  } = options;

  const normalizedStatus = String(status || "recovery").toLowerCase();
  const safeLimit = Math.min(Math.max(Number(limit) || 300, 1), 1000);

  const ulds = await ensureRecoveryDatasetLoaded();

  const filteredUlds = ulds.filter((uld) => {
    const uldStatus = asText(uld.status, "").toLowerCase();

    if (normalizedStatus === "critical") {
      return uldStatus.includes("critical");
    }

    if (
      normalizedStatus === "warning" ||
      normalizedStatus === "operational_warning" ||
      normalizedStatus === "operational warning"
    ) {
      return uldStatus.includes("operational warning") || uldStatus === "warning";
    }

    if (normalizedStatus === "normal") {
      return uldStatus === "normal";
    }

    if (normalizedStatus === "recovery") {
      return (
        uldStatus.includes("critical") ||
        uldStatus.includes("operational warning") ||
        uldStatus === "warning"
      );
    }

    return true;
  });

  const optionsList = filteredUlds.slice(0, safeLimit).map((uld) => {
    const uldContext = buildUldRecoveryContext(uld, cargoPriority);
    const incidentDiagnosis = detectRecoveryScenarioFromUld(uldContext);
    const scenario = getRecoveryScenarioById(
      incidentDiagnosis.primaryScenarioId
    );

    return {
      id: uldContext.uldId,
      label: `${uldContext.uldId} | ${uldContext.status} | ${uldContext.currentAirport || "Unknown"} | ${uldContext.technologyLayer || "Unknown"} | ${incidentDiagnosis.primaryScenarioId}`,
      status: uldContext.status,
      airport: uldContext.currentAirport,
      route: `${uldContext.originAirport || "Unknown"} to ${uldContext.destinationAirport || "Unknown"}`,
      flightNumber: uldContext.flightNumber,
      trackingLayer: uldContext.technologyLayer,
      currentStage: uldContext.currentStage,
      batteryPct: uldContext.batteryPct,
      signalGapHrs: uldContext.timeSinceLastSignalHrs,
      dwellTimeHrs: uldContext.dwellTimeHrs,
      suggestedScenarioId: incidentDiagnosis.primaryScenarioId,
      suggestedScenarioTitle: scenario?.title || "Unknown scenario",
      incidentType: incidentDiagnosis.incidentType,
      severity: incidentDiagnosis.severity,
    };
  });

  return {
    success: true,
    statusFilter: normalizedStatus,
    totalMatched: filteredUlds.length,
    returned: optionsList.length,
    options: optionsList,
  };
}

module.exports = {
  recoveryScenarioPackets,
  getRecoveryScenarios,
  getRecoveryScenarioById,
  analyzeRecoveryScenario,

  findUldForRecovery,
  analyzeDatasetConnectedRecovery,
  buildUldRecoveryContext,
  detectRecoveryScenarioFromUld,

  buildVisualPlayback,
  getVisualScenarioConfig,
  getRecoveryUldOptions,
};