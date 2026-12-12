// frontend/src/pages/RecoverySimulationPage.jsx

import { useEffect, useMemo, useState } from "react";
import {
  analyzeRecoveryScenario,
  findRecoveryUld,
  getRecoveryScenarios,
  getRecoveryUldOptions,
} from "../api/recoveryApi";

const cargoPriorityOptions = [
  "Normal",
  "High Value",
  "Medical",
  "Defense",
  "Emergency",
];

const fallbackStages = [
  { key: "dataset", number: 1, title: "Dataset Record Found", layer: "Dataset", icon: "DB", status: "pending" },
  { key: "context", number: 2, title: "ULD Context Built", layer: "Context", icon: "CTX", status: "pending" },
  { key: "diagnosis", number: 3, title: "Incident Diagnosed", layer: "Rules", icon: "!", status: "pending" },
  { key: "rfid", number: 4, title: "RFID Checkpoint", layer: "RFID", icon: "RFID", status: "pending" },
  { key: "ble", number: 5, title: "BLE Indoor Recovery", layer: "BLE", icon: "BLE", status: "pending" },
  { key: "nbiot", number: 6, title: "NB-IoT Outdoor Tracking", layer: "NB-IoT", icon: "NB", status: "pending" },
  { key: "iridium", number: 7, title: "Iridium Fallback", layer: "Iridium", icon: "SAT", status: "pending" },
  { key: "human", number: 8, title: "Human Review", layer: "Manager", icon: "HUM", status: "pending" },
  { key: "recovery", number: 9, title: "Recovery Confirmed", layer: "Outcome", icon: "OK", status: "pending" },
];

const statusLabels = {
  completed: "Completed",
  failed: "Failed",
  warning: "Warning",
  in_progress: "In Progress",
  human_required: "Human Required",
  pending: "Pending",
  not_required: "Not Required",
};

function safeValue(value, fallback = "-") {
  if (value === undefined || value === null || value === "") return fallback;
  return value;
}

function normalizeText(value) {
  return String(value || "").toLowerCase();
}

function getStatusClass(status) {
  switch (status) {
    case "completed":
      return "play-status-completed";
    case "failed":
      return "play-status-failed";
    case "warning":
      return "play-status-warning";
    case "in_progress":
      return "play-status-active";
    case "human_required":
      return "play-status-human";
    case "not_required":
      return "play-status-not-required";
    default:
      return "play-status-pending";
  }
}

function getStageCardClass(status) {
  switch (status) {
    case "completed":
      return "stage-card completed";
    case "failed":
      return "stage-card failed";
    case "warning":
      return "stage-card warning";
    case "in_progress":
      return "stage-card active";
    case "human_required":
      return "stage-card human";
    case "not_required":
      return "stage-card not-required";
    default:
      return "stage-card pending";
  }
}

function isRecoveryConfirmedText(value) {
  const text = normalizeText(value);
  return (
    text.includes("recover") ||
    text.includes("confirm") ||
    text.includes("monitoring confirmed") ||
    text.includes("no recovery")
  );
}

function buildMonitoringStages({ baseStages, isMonitoringOnly, hasUldData, hasResult, managerStatus }) {
  if (!isMonitoringOnly || !hasUldData) {
    return baseStages;
  }

  const finalConfirmed = hasResult || isRecoveryConfirmedText(managerStatus);

  return baseStages.map((stage, index) => {
    if (index <= 2) {
      return { ...stage, status: "completed" };
    }

    if (stage.key === "recovery") {
      return {
        ...stage,
        title: "Monitoring Confirmed",
        layer: "Outcome",
        status: finalConfirmed ? "completed" : "pending",
      };
    }

    return {
      ...stage,
      status: "not_required",
    };
  });
}

function getAnimatedStages(baseStages, playbackIndex, hasResult, managerStatus) {
  if (!hasResult) return baseStages;

  const finalDecisionReached = isRecoveryConfirmedText(managerStatus);

  return baseStages.map((stage, index) => {
    if (stage.status === "not_required") {
      return stage;
    }

    if (finalDecisionReached && stage.status === "completed") {
      return stage;
    }

    if (stage.key === "recovery" && stage.status === "completed") {
      return stage;
    }

    if (finalDecisionReached && stage.key === "recovery") {
      return { ...stage, status: "completed" };
    }

    if (stage.status === "human_required") {
      return stage;
    }

    if (index > playbackIndex) {
      return { ...stage, status: "pending" };
    }

    if (index < playbackIndex) {
      if (["failed", "warning"].includes(stage.status)) {
        return stage;
      }

      return { ...stage, status: "completed" };
    }

    if (index === playbackIndex) {
      if (["failed", "warning"].includes(stage.status)) {
        return stage;
      }

      return { ...stage, status: "in_progress" };
    }

    return stage;
  });
}

function Field({ label, value }) {
  return (
    <div className="mini-field">
      <span>{label}</span>
      <strong>{safeValue(value)}</strong>
    </div>
  );
}

function detectDarkModeFromApp() {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return false;
  }

  const root = document.documentElement;
  const body = document.body;

  const tokens = [
    root.className,
    body.className,
    root.getAttribute("data-theme"),
    body.getAttribute("data-theme"),
    root.getAttribute("data-bs-theme"),
    body.getAttribute("data-bs-theme"),
    root.getAttribute("data-color-mode"),
    body.getAttribute("data-color-mode"),
    root.style.colorScheme,
    body.style.colorScheme,
    window.localStorage.getItem("theme"),
    window.localStorage.getItem("color-theme"),
    window.localStorage.getItem("appearance"),
    window.localStorage.getItem("vite-ui-theme"),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  if (tokens.includes("dark")) return true;
  if (tokens.includes("light")) return false;

  const bodyBg = window.getComputedStyle(body).backgroundColor;

  if (
    bodyBg.includes("15, 23, 42") ||
    bodyBg.includes("17, 24, 39") ||
    bodyBg.includes("2, 6, 23") ||
    bodyBg.includes("0, 0, 0")
  ) {
    return true;
  }

  return window.matchMedia?.("(prefers-color-scheme: dark)")?.matches || false;
}

function RecoverySimulationPage() {
  const [scenarios, setScenarios] = useState([]);
  const [selectedScenarioId, setSelectedScenarioId] = useState("");
  const [uldId, setUldId] = useState("");
  const [currentStage, setCurrentStage] = useState("");
  const [cargoPriority, setCargoPriority] = useState("Normal");

  const [uldRiskFilter, setUldRiskFilter] = useState("recovery");
  const [uldOptions, setUldOptions] = useState([]);
  const [selectedUldOption, setSelectedUldOption] = useState("");
  const [loadingUldOptions, setLoadingUldOptions] = useState(false);

  const [lookupResult, setLookupResult] = useState(null);

  const [loadingScenarios, setLoadingScenarios] = useState(true);
  const [findingUld, setFindingUld] = useState(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");

  const [result, setResult] = useState(null);
  const [managerStatus, setManagerStatus] = useState("");
  const [playbackIndex, setPlaybackIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(false);

  useEffect(() => {
    function updateTheme() {
      setIsDarkMode(detectDarkModeFromApp());
    }

    updateTheme();

    const observer = new MutationObserver(updateTheme);

    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "data-theme", "data-bs-theme", "data-color-mode", "style"],
    });

    observer.observe(document.body, {
      attributes: true,
      attributeFilter: ["class", "data-theme", "data-bs-theme", "data-color-mode", "style"],
    });

    window.addEventListener("storage", updateTheme);

    const mediaQuery = window.matchMedia?.("(prefers-color-scheme: dark)");
    mediaQuery?.addEventListener?.("change", updateTheme);

    return () => {
      observer.disconnect();
      window.removeEventListener("storage", updateTheme);
      mediaQuery?.removeEventListener?.("change", updateTheme);
    };
  }, []);

  useEffect(() => {
    let mounted = true;

    async function loadScenarios() {
      try {
        setLoadingScenarios(true);
        setError("");

        const data = await getRecoveryScenarios();
        if (!mounted) return;

        const list = data.scenarios || [];
        setScenarios(list);

        if (list.length > 0 && !selectedScenarioId) {
          setSelectedScenarioId(list[0].id);
          setCurrentStage(list[0].stage || "");
        }
      } catch (err) {
        if (!mounted) return;
        setError(err.message || "Failed to load recovery scenarios.");
      } finally {
        if (mounted) setLoadingScenarios(false);
      }
    }

    loadScenarios();

    return () => {
      mounted = false;
    };
  }, [selectedScenarioId]);

  useEffect(() => {
    let mounted = true;

    async function loadUldOptions() {
      try {
        setLoadingUldOptions(true);
        setError("");

        const data = await getRecoveryUldOptions({
          status: uldRiskFilter,
          limit: 300,
          cargoPriority,
        });

        if (!mounted) return;

        const list = data.options || [];
        setUldOptions(list);

        if (list.length > 0) {
          const first = list[0];

          setSelectedUldOption(first.id);
          setUldId(first.id);

          if (first.suggestedScenarioId) {
            setSelectedScenarioId(first.suggestedScenarioId);
          }

          if (first.currentStage) {
            setCurrentStage(first.currentStage);
          }

          setLookupResult(null);
          setResult(null);
          setManagerStatus("");
          setPlaybackIndex(0);
          setPlaying(false);
        } else {
          setSelectedUldOption("");
          setUldId("");
        }
      } catch (err) {
        if (!mounted) return;
        setUldOptions([]);
        setSelectedUldOption("");
        setError(err.message || "Failed to load ULD options.");
      } finally {
        if (mounted) setLoadingUldOptions(false);
      }
    }

    loadUldOptions();

    return () => {
      mounted = false;
    };
  }, [uldRiskFilter, cargoPriority]);

  const selectedScenario = useMemo(() => {
    return scenarios.find((item) => item.id === selectedScenarioId);
  }, [scenarios, selectedScenarioId]);

  const activePlayback =
    result?.visualPlayback || lookupResult?.visualPlayback || {
      activeStageIndex: 0,
      visualMessage: "Select a ULD and run playback.",
      nextAction: "Select a ULD first.",
      stages: fallbackStages,
      compactTimeline: [],
      recoveryAllowed: false,
    };

  const rawStages = activePlayback.stages?.length
    ? activePlayback.stages
    : fallbackStages;

  const activeDiagnosis =
    result?.incidentDiagnosis || lookupResult?.incidentDiagnosis || null;

  const activeUldContext =
    result?.uldContext || lookupResult?.uldContext || null;

  const hasUldData = Boolean(activeUldContext || lookupResult?.found || result);

  const isMonitoringOnly =
    selectedScenarioId === "M1" ||
    activeDiagnosis?.selectedScenarioId === "M1" ||
    activeDiagnosis?.primaryScenarioId === "M1" ||
    normalizeText(activeDiagnosis?.severity).includes("normal") ||
    normalizeText(activeDiagnosis?.incidentType).includes("monitoring");

  const activeStages = buildMonitoringStages({
    baseStages: rawStages,
    isMonitoringOnly,
    hasUldData,
    hasResult: Boolean(result),
    managerStatus,
  });

  const displayStages = getAnimatedStages(
    activeStages,
    playbackIndex,
    Boolean(result),
    managerStatus
  );

  const timelineItems =
    isMonitoringOnly && hasUldData
      ? [
          { label: "Dataset Found", status: "completed" },
          { label: "Context Built", status: "completed" },
          { label: "No Issue Found", status: "completed" },
          { label: "Monitoring Only", status: result ? "completed" : "pending" },
          { label: "No Recovery Required", status: result ? "completed" : "pending" },
        ]
      : activePlayback.compactTimeline || [];

  useEffect(() => {
    if (!playing || !result) return undefined;

    const stopIndex = Number(activePlayback.activeStageIndex || 0);

    const timer = window.setInterval(() => {
      setPlaybackIndex((current) => {
        if (current >= stopIndex) {
          window.clearInterval(timer);
          setPlaying(false);
          return current;
        }

        return current + 1;
      });
    }, 700);

    return () => window.clearInterval(timer);
  }, [playing, result, activePlayback.activeStageIndex]);

  function resetOutput() {
    setError("");
    setResult(null);
    setManagerStatus("");
    setPlaybackIndex(0);
    setPlaying(false);
  }

  function handleUldOptionChange(event) {
    const nextUldId = event.target.value;
    const selected = uldOptions.find((item) => item.id === nextUldId);

    setSelectedUldOption(nextUldId);
    setUldId(nextUldId);
    setLookupResult(null);
    setResult(null);
    setManagerStatus("");
    setPlaybackIndex(0);
    setPlaying(false);
    setError("");

    if (selected?.suggestedScenarioId) {
      setSelectedScenarioId(selected.suggestedScenarioId);
    }

    if (selected?.currentStage) {
      setCurrentStage(selected.currentStage);
    }
  }

  async function lookupUld() {
    const cleanUldId = uldId.trim();

    if (!cleanUldId) {
      setError("Please select or enter a ULD ID first.");
      return null;
    }

    try {
      setFindingUld(true);
      setError("");
      setResult(null);
      setManagerStatus("");
      setPlaybackIndex(0);
      setPlaying(false);

      const data = await findRecoveryUld(cleanUldId, cargoPriority);

      setLookupResult(data);

      if (data?.suggestedScenario?.id) {
        setSelectedScenarioId(data.suggestedScenario.id);
      }

      if (data?.uldContext?.currentStage) {
        setCurrentStage(data.uldContext.currentStage);
      }

      return data;
    } catch (err) {
      const notFound = {
        success: true,
        found: false,
        datasetMatched: false,
        searchedUldId: cleanUldId.toUpperCase(),
        message:
          err.message ||
          "ULD was not found in the 5,000-record synthetic dataset.",
      };

      setLookupResult(notFound);
      setError("");
      return notFound;
    } finally {
      setFindingUld(false);
    }
  }

  function handleScenarioChange(event) {
    const nextId = event.target.value;
    setSelectedScenarioId(nextId);
    resetOutput();
  }

  async function handleFindUld() {
    await lookupUld();
  }

  async function handleRunPlayback(event) {
    event.preventDefault();

    if (!selectedScenarioId) {
      setError("Please select a recovery scenario.");
      return;
    }

    try {
      setRunning(true);
      setError("");
      setResult(null);
      setManagerStatus("");
      setPlaybackIndex(0);
      setPlaying(false);

      let verifiedLookup = lookupResult;

      if (!verifiedLookup?.found) {
        verifiedLookup = await lookupUld();
      }

      if (!verifiedLookup?.found) {
        setError("ULD was not found in the dataset. Please select a valid dataset ULD.");
        return;
      }

      const payload = {
        uldId: verifiedLookup.uldContext.uldId,
        useDataset: true,
        scenarioId: selectedScenarioId,
        cargoPriority,
        allowScenarioOverride: true,
      };

      const data = await analyzeRecoveryScenario(payload);

      const diagnosis = data?.incidentDiagnosis || {};
      const dataIsMonitoring =
        selectedScenarioId === "M1" ||
        diagnosis.selectedScenarioId === "M1" ||
        diagnosis.primaryScenarioId === "M1" ||
        normalizeText(diagnosis.severity).includes("normal") ||
        normalizeText(diagnosis.incidentType).includes("monitoring");

      setResult(data);

      if (dataIsMonitoring) {
        setManagerStatus("No Recovery Required");
        setPlaybackIndex(8);
        setPlaying(false);
      } else {
        setManagerStatus(data?.dashboard?.defaultStatus || "Under Investigation");
        setPlaybackIndex(0);
        setPlaying(true);
      }
    } catch (err) {
      setError(err.message || "Failed to run recovery playback.");
    } finally {
      setRunning(false);
    }
  }

  function handleConfirmRecovery() {
    setManagerStatus(isMonitoringOnly ? "Monitoring Confirmed" : "Recovered");
    setPlaybackIndex(8);
    setPlaying(false);
  }

  function handleEscalate() {
    setManagerStatus("Escalated");
    setPlaybackIndex(7);
    setPlaying(false);
  }

  function getManagerActionText() {
    if (!result && lookupResult?.found) {
      return "Run playback to generate the recovery path.";
    }

    if (isMonitoringOnly) {
      return "Continue monitoring. No critical recovery action is required now.";
    }

    return (
      result?.recoveryPlan?.managerAction ||
      activePlayback.nextAction ||
      "Review incident and decide recovery action."
    );
  }

  function getDisplayManagerStatus() {
    if (!managerStatus) return "-";

    if (isMonitoringOnly && normalizeText(managerStatus).includes("recover")) {
      return "Monitoring Confirmed";
    }

    return managerStatus;
  }

  return (
    <div className={`visual-recovery-page ${isDarkMode ? "theme-dark" : "theme-light"}`}>
      <style>{`
        .visual-recovery-page {
          --vr-bg: #f6f8fb;
          --vr-card: rgba(255, 255, 255, 0.96);
          --vr-card-solid: #ffffff;
          --vr-soft: #f8fafc;
          --vr-text: #0f172a;
          --vr-title: #020617;
          --vr-muted: #64748b;
          --vr-label: #334155;
          --vr-border: #e2e8f0;
          --vr-input: #ffffff;
          --vr-input-text: #0f172a;
          --vr-shadow: 0 16px 40px rgba(15, 23, 42, 0.08);
          --vr-strong-shadow: 0 18px 44px rgba(15, 23, 42, 0.09);

          min-height: 100vh;
          width: 100%;
          padding: 24px;
          background: var(--vr-bg);
          color: var(--vr-text);
          font-family: Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
          transition: background 0.2s ease, color 0.2s ease;
        }

        .visual-recovery-page.theme-dark,
        .dark .visual-recovery-page,
        body.dark .visual-recovery-page,
        html.dark .visual-recovery-page,
        [data-theme="dark"] .visual-recovery-page,
        [data-bs-theme="dark"] .visual-recovery-page {
          --vr-bg: #0f172a;
          --vr-card: rgba(15, 23, 42, 0.96);
          --vr-card-solid: #111827;
          --vr-soft: #1e293b;
          --vr-text: #e5e7eb;
          --vr-title: #f8fafc;
          --vr-muted: #cbd5e1;
          --vr-label: #dbeafe;
          --vr-border: #334155;
          --vr-input: #111827;
          --vr-input-text: #f8fafc;
          --vr-shadow: 0 16px 40px rgba(0, 0, 0, 0.30);
          --vr-strong-shadow: 0 18px 44px rgba(0, 0, 0, 0.34);
        }

        .visual-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 16px;
          margin-bottom: 20px;
        }

        .visual-title {
          margin: 0;
          font-size: 31px;
          font-weight: 950;
          letter-spacing: -0.04em;
          color: var(--vr-title);
        }

        .playback-input-card {
          display: grid;
          /* Wraps to the available width instead of forcing a fixed 8-column row,
             so the controls never overflow the card next to the app sidebar. */
          grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
          gap: 14px;
          align-items: end;
          margin-bottom: 18px;
          padding: 18px;
          border: 1px solid var(--vr-border);
          border-radius: 22px;
          background: var(--vr-card);
          box-shadow: var(--vr-shadow);
        }

        .playback-input-card > * {
          min-width: 0;
        }

        .field-group-wide {
          grid-column: span 2;
        }

        .field-group label {
          display: block;
          margin-bottom: 8px;
          font-size: 12px;
          font-weight: 950;
          text-transform: uppercase;
          letter-spacing: 0.07em;
          color: var(--vr-label);
        }

        .visual-input,
        .visual-select {
          width: 100%;
          min-height: 46px;
          border: 1px solid var(--vr-border);
          border-radius: 13px;
          background: var(--vr-input);
          color: var(--vr-input-text);
          padding: 10px 12px;
          font-size: 14px;
          font-weight: 750;
          outline: none;
        }

        .visual-select option {
          background: var(--vr-input);
          color: var(--vr-input-text);
        }

        .visual-input:focus,
        .visual-select:focus {
          border-color: #2563eb;
          box-shadow: 0 0 0 4px rgba(37, 99, 235, 0.22);
        }

        .find-btn,
        .run-btn {
          min-height: 46px;
          border: none;
          border-radius: 13px;
          padding: 0 18px;
          font-size: 14px;
          font-weight: 950;
          cursor: pointer;
          white-space: nowrap;
        }

        .find-btn {
          background: #0f766e;
          color: #ffffff;
        }

        .run-btn {
          background: #2563eb;
          color: #ffffff;
        }

        /* Keeps white text on the coloured buttons; the global light-theme
           rule in index.css would otherwise make it inherit dark text. */
        .visual-recovery-page .find-btn,
        .visual-recovery-page .run-btn {
          color: #ffffff;
        }

        .find-btn:disabled,
        .run-btn:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .error-box {
          margin-bottom: 16px;
          padding: 12px 14px;
          border-radius: 16px;
          border: 1px solid #fecaca;
          background: #fee2e2;
          color: #991b1b;
          font-size: 14px;
          font-weight: 900;
        }

        .theme-dark .error-box {
          border-color: #7f1d1d;
          background: rgba(127, 29, 29, 0.35);
          color: #fecaca;
        }

        .playback-canvas-card {
          padding: 18px;
          border-radius: 24px;
          background: var(--vr-card);
          border: 1px solid var(--vr-border);
          box-shadow: var(--vr-strong-shadow);
        }

        .canvas-top {
          display: flex;
          justify-content: space-between;
          gap: 16px;
          align-items: center;
          margin-bottom: 18px;
        }

        .canvas-label {
          margin: 0;
          font-size: 12px;
          font-weight: 950;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          color: var(--vr-label);
        }

        .stage-flow {
          display: grid;
          grid-template-columns: repeat(9, minmax(118px, 1fr));
          gap: 14px;
          align-items: stretch;
          overflow-x: auto;
          padding: 10px 4px 4px;
        }

        .stage-cell {
          position: relative;
          min-width: 118px;
        }

        .stage-cell:not(:last-child)::after {
          content: "";
          position: absolute;
          top: 72px;
          right: -14px;
          width: 14px;
          height: 3px;
          background: var(--vr-border);
          z-index: 1;
        }

        .stage-cell.link-completed:not(:last-child)::after {
          background: linear-gradient(90deg, #22c55e, #2563eb);
        }

        .stage-cell.link-active:not(:last-child)::after {
          background: #2563eb;
          box-shadow: 0 0 14px rgba(37, 99, 235, 0.55);
        }

        .stage-card {
          position: relative;
          z-index: 2;
          min-height: 190px;
          border-radius: 20px;
          border: 1px solid var(--vr-border);
          background: var(--vr-soft);
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 10px;
          padding: 14px 10px;
          text-align: center;
          transition: all 0.25s ease;
        }

        .stage-card.completed {
          border-color: #86efac;
          background: #f0fdf4;
        }

        .stage-card.active {
          border-color: #60a5fa;
          background: #eff6ff;
          box-shadow: 0 18px 35px rgba(37, 99, 235, 0.20);
          transform: translateY(-4px);
        }

        .stage-card.warning {
          border-color: #fbbf24;
          background: #fffbeb;
        }

        .stage-card.failed {
          border-color: #fca5a5;
          background: #fef2f2;
        }

        .stage-card.human {
          border-color: #c4b5fd;
          background: #f5f3ff;
        }

        .stage-card.not-required {
          border-color: var(--vr-border);
          background: var(--vr-soft);
          opacity: 0.88;
        }

        .stage-card.pending {
          opacity: 0.72;
        }

        .theme-dark .stage-card.completed {
          background: rgba(22, 163, 74, 0.18);
          border-color: #22c55e;
        }

        .theme-dark .stage-card.active {
          background: rgba(37, 99, 235, 0.22);
          border-color: #60a5fa;
        }

        .theme-dark .stage-card.warning {
          background: rgba(245, 158, 11, 0.18);
          border-color: #f59e0b;
        }

        .theme-dark .stage-card.failed {
          background: rgba(220, 38, 38, 0.18);
          border-color: #f87171;
        }

        .theme-dark .stage-card.human {
          background: rgba(124, 58, 237, 0.18);
          border-color: #a78bfa;
        }

        .stage-number {
          position: absolute;
          top: -12px;
          left: 50%;
          transform: translateX(-50%);
          width: 30px;
          height: 30px;
          border-radius: 999px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 13px;
          font-weight: 950;
          background: #94a3b8;
          color: #ffffff;
        }

        .stage-card.completed .stage-number {
          background: #16a34a;
        }

        .stage-card.active .stage-number {
          background: #2563eb;
        }

        .stage-card.warning .stage-number {
          background: #f59e0b;
        }

        .stage-card.failed .stage-number {
          background: #dc2626;
        }

        .stage-card.human .stage-number {
          background: #7c3aed;
        }

        .stage-card.not-required .stage-number {
          background: #64748b;
        }

        .stage-icon {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 52px;
          height: 52px;
          border-radius: 18px;
          background: var(--vr-card-solid);
          border: 1px solid var(--vr-border);
          color: var(--vr-title);
          font-size: 16px;
          font-weight: 950;
        }

        .stage-title {
          min-height: 38px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 13px;
          line-height: 1.25;
          font-weight: 950;
          color: var(--vr-title);
        }

        .stage-layer {
          font-size: 11px;
          font-weight: 900;
          color: var(--vr-muted);
          text-transform: uppercase;
          letter-spacing: 0.05em;
        }

        .status-pill {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          padding: 6px 9px;
          border-radius: 999px;
          font-size: 11px;
          font-weight: 950;
          white-space: nowrap;
        }

        .play-status-completed {
          background: #dcfce7;
          color: #166534;
          border: 1px solid #86efac;
        }

        .play-status-failed {
          background: #fee2e2;
          color: #991b1b;
          border: 1px solid #fecaca;
        }

        .play-status-warning {
          background: #fef3c7;
          color: #92400e;
          border: 1px solid #fcd34d;
        }

        .play-status-active {
          background: #dbeafe;
          color: #1d4ed8;
          border: 1px solid #93c5fd;
        }

        .play-status-human {
          background: #ede9fe;
          color: #5b21b6;
          border: 1px solid #c4b5fd;
        }

        .play-status-pending,
        .play-status-not-required {
          background: #e2e8f0;
          color: #475569;
          border: 1px solid #cbd5e1;
        }

        .theme-dark .play-status-completed {
          background: rgba(22, 163, 74, 0.24);
          color: #bbf7d0;
          border-color: #22c55e;
        }

        .theme-dark .play-status-failed {
          background: rgba(220, 38, 38, 0.24);
          color: #fecaca;
          border-color: #f87171;
        }

        .theme-dark .play-status-warning {
          background: rgba(245, 158, 11, 0.24);
          color: #fde68a;
          border-color: #fbbf24;
        }

        .theme-dark .play-status-active {
          background: rgba(37, 99, 235, 0.24);
          color: #bfdbfe;
          border-color: #60a5fa;
        }

        .theme-dark .play-status-human {
          background: rgba(124, 58, 237, 0.24);
          color: #ddd6fe;
          border-color: #a78bfa;
        }

        .theme-dark .play-status-pending,
        .theme-dark .play-status-not-required {
          background: #334155;
          color: #e2e8f0;
          border-color: #475569;
        }

        .legend-row {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: center;
          gap: 14px;
          margin-top: 18px;
          color: var(--vr-label);
          font-size: 13px;
          font-weight: 850;
        }

        .legend-dot {
          width: 10px;
          height: 10px;
          border-radius: 999px;
          display: inline-flex;
          margin-right: 6px;
        }

        .dot-completed { background: #16a34a; }
        .dot-active { background: #2563eb; }
        .dot-warning { background: #f59e0b; }
        .dot-human { background: #7c3aed; }
        .dot-pending { background: #94a3b8; }

        .timeline-strip {
          margin-top: 18px;
          border: 1px solid var(--vr-border);
          border-radius: 18px;
          background: var(--vr-card-solid);
          padding: 14px;
        }

        .timeline-title {
          margin: 0 0 12px;
          font-size: 12px;
          font-weight: 950;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          color: var(--vr-label);
        }

        .timeline-items {
          display: flex;
          gap: 10px;
          overflow-x: auto;
          padding-bottom: 4px;
        }

        .timeline-chip {
          min-width: 165px;
          border-radius: 14px;
          border: 1px solid var(--vr-border);
          background: var(--vr-soft);
          padding: 10px 12px;
          font-size: 12px;
          font-weight: 900;
          color: var(--vr-label);
        }

        .timeline-chip.completed {
          border-color: #bbf7d0;
          background: #f0fdf4;
          color: #166534;
        }

        .timeline-chip.in_progress {
          border-color: #bfdbfe;
          background: #eff6ff;
          color: #1d4ed8;
        }

        .timeline-chip.human_required {
          border-color: #c4b5fd;
          background: #f5f3ff;
          color: #5b21b6;
        }

        .theme-dark .timeline-chip.completed {
          background: rgba(22, 163, 74, 0.18);
          color: #bbf7d0;
          border-color: #22c55e;
        }

        .theme-dark .timeline-chip.in_progress {
          background: rgba(37, 99, 235, 0.22);
          color: #bfdbfe;
          border-color: #60a5fa;
        }

        .theme-dark .timeline-chip.human_required {
          background: rgba(124, 58, 237, 0.18);
          color: #ddd6fe;
          border-color: #a78bfa;
        }

        .summary-grid {
          display: grid;
          grid-template-columns: 1fr 1fr 1fr;
          gap: 18px;
          margin-top: 18px;
        }

        .summary-card {
          border: 1px solid var(--vr-border);
          border-radius: 22px;
          background: var(--vr-card);
          box-shadow: 0 14px 36px rgba(15, 23, 42, 0.07);
          padding: 18px;
        }

        .theme-dark .summary-card {
          box-shadow: 0 14px 36px rgba(0, 0, 0, 0.25);
        }

        .summary-title {
          display: flex;
          align-items: center;
          gap: 10px;
          margin: 0 0 16px;
          font-size: 18px;
          font-weight: 950;
          color: var(--vr-title);
        }

        .summary-icon {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 34px;
          height: 34px;
          border-radius: 13px;
          background: #eff6ff;
          color: #2563eb;
          font-size: 18px;
        }

        .theme-dark .summary-icon {
          background: rgba(37, 99, 235, 0.20);
          color: #93c5fd;
        }

        .mini-field-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 10px 14px;
        }

        .mini-field {
          border-radius: 14px;
          background: var(--vr-soft);
          border: 1px solid var(--vr-border);
          padding: 10px 12px;
        }

        .mini-field span {
          display: block;
          margin-bottom: 5px;
          font-size: 11px;
          font-weight: 950;
          text-transform: uppercase;
          letter-spacing: 0.06em;
          color: var(--vr-muted);
        }

        .mini-field strong {
          display: block;
          font-size: 13px;
          font-weight: 950;
          line-height: 1.35;
          color: var(--vr-title);
          word-break: break-word;
        }

        .incident-table {
          display: grid;
          gap: 9px;
        }

        .incident-row {
          display: grid;
          grid-template-columns: 145px 1fr;
          gap: 12px;
          align-items: start;
          font-size: 13px;
          line-height: 1.45;
        }

        .incident-row span {
          font-weight: 950;
          color: var(--vr-muted);
        }

        .incident-row strong {
          font-weight: 900;
          color: var(--vr-title);
        }

        .severity-badge {
          display: inline-flex;
          padding: 5px 9px;
          border-radius: 999px;
          font-size: 12px;
          font-weight: 950;
          background: #e2e8f0;
          color: #334155;
          border: 1px solid #cbd5e1;
        }

        .severity-badge.critical {
          background: #fee2e2;
          color: #991b1b;
          border-color: #fecaca;
        }

        .severity-badge.warning {
          background: #fef3c7;
          color: #92400e;
          border-color: #fcd34d;
        }

        .confidence-badge {
          display: inline-flex;
          padding: 5px 9px;
          border-radius: 999px;
          font-size: 12px;
          font-weight: 950;
          background: #dcfce7;
          color: #166534;
          border: 1px solid #86efac;
        }

        .theme-dark .severity-badge {
          background: #334155 !important;
          color: #f8fafc !important;
          border-color: #475569 !important;
        }

        .theme-dark .severity-badge.critical {
          background: rgba(220, 38, 38, 0.24) !important;
          color: #fecaca !important;
          border-color: #f87171 !important;
        }

        .theme-dark .severity-badge.warning {
          background: rgba(245, 158, 11, 0.24) !important;
          color: #fde68a !important;
          border-color: #fbbf24 !important;
        }

        .theme-dark .confidence-badge {
          background: rgba(22, 163, 74, 0.24) !important;
          color: #bbf7d0 !important;
          border: 1px solid #22c55e !important;
        }

        .reason-box {
          margin-top: 12px;
          padding: 12px;
          border-radius: 14px;
          background: var(--vr-soft);
          border: 1px solid var(--vr-border);
          color: var(--vr-label);
          font-size: 13px;
          line-height: 1.5;
          font-weight: 750;
        }

        .action-main {
          display: grid;
          grid-template-columns: 140px 1fr;
          gap: 12px;
          margin-bottom: 14px;
          font-size: 13px;
          line-height: 1.5;
        }

        .action-main span {
          font-weight: 950;
          color: var(--vr-muted);
        }

        .action-main strong {
          font-weight: 850;
          color: var(--vr-title);
        }

        .final-status {
          display: inline-flex;
          padding: 6px 10px;
          border-radius: 999px;
          background: #dbeafe;
          color: #1d4ed8;
          border: 1px solid #93c5fd;
          font-size: 12px;
          font-weight: 950;
        }

        .theme-dark .final-status {
          background: rgba(37, 99, 235, 0.24) !important;
          color: #bfdbfe !important;
          border: 1px solid #60a5fa !important;
        }

        .action-buttons {
          display: grid;
          grid-template-columns: 1fr 1.4fr;
          gap: 12px;
          margin-top: 16px;
        }

        .escalate-btn,
        .confirm-btn {
          min-height: 46px;
          border-radius: 14px;
          font-size: 14px;
          font-weight: 950;
          cursor: pointer;
        }

        .escalate-btn {
          border: 1px solid var(--vr-border);
          background: var(--vr-card-solid);
          color: var(--vr-title);
        }

        .confirm-btn {
          border: none;
          background: #2563eb;
          color: #ffffff;
        }

        .empty-help {
          min-height: 155px;
          display: flex;
          align-items: center;
          justify-content: center;
          text-align: center;
          border-radius: 16px;
          border: 1px dashed var(--vr-border);
          background: var(--vr-soft);
          color: var(--vr-muted);
          font-size: 14px;
          font-weight: 850;
          line-height: 1.45;
          padding: 18px;
        }


        @media (max-width: 1100px) {
          .summary-grid {
            grid-template-columns: 1fr;
          }
        }

        @media (max-width: 820px) {
          .visual-recovery-page {
            padding: 16px;
          }

          .visual-header {
            flex-direction: column;
          }

          .visual-title {
            font-size: 24px;
          }

          .playback-input-card {
            grid-template-columns: 1fr;
          }

          .field-group-wide {
            grid-column: auto;
          }

          .stage-flow {
            grid-template-columns: repeat(9, 132px);
          }

          .mini-field-grid {
            grid-template-columns: 1fr;
          }

          .incident-row,
          .action-main {
            grid-template-columns: 1fr;
          }

          .action-buttons {
            grid-template-columns: 1fr;
          }
        }
      `}</style>

      <div className="visual-header">
        <div>
          <h1 className="visual-title">Visual Recovery Playback Engine</h1>
        </div>
      </div>

      {error && <div className="error-box">{error}</div>}

      <form className="playback-input-card" onSubmit={handleRunPlayback}>
        <div className="field-group">
          <label>ULD Risk Group</label>
          <select
            className="visual-select"
            value={uldRiskFilter}
            onChange={(event) => {
              setUldRiskFilter(event.target.value);
              setLookupResult(null);
              resetOutput();
            }}
          >
            <option value="recovery">Critical + Operational Warning</option>
            <option value="critical">Critical Only</option>
            <option value="warning">Operational Warning Only</option>
            <option value="normal">Normal Only</option>
            <option value="all">All Dataset ULDs</option>
          </select>
        </div>

        <div className="field-group field-group-wide">
          <label>Select Dataset ULD</label>
          <select
            className="visual-select"
            value={selectedUldOption}
            onChange={handleUldOptionChange}
            disabled={loadingUldOptions || uldOptions.length === 0}
          >
            {loadingUldOptions && <option>Loading ULDs...</option>}

            {!loadingUldOptions && uldOptions.length === 0 && (
              <option>No ULD found</option>
            )}

            {!loadingUldOptions &&
              uldOptions.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
          </select>
        </div>

        <div className="field-group">
          <label>ULD ID</label>
          <input
            className="visual-input"
            value={uldId}
            onChange={(event) => {
              setUldId(event.target.value);
              setSelectedUldOption("");
              setLookupResult(null);
              resetOutput();
            }}
            placeholder="Example: AKE10479KE"
          />
        </div>

        <div className="field-group">
          <label>Scenario Packet</label>
          <select
            className="visual-select"
            value={selectedScenarioId}
            onChange={handleScenarioChange}
            disabled={loadingScenarios}
          >
            {loadingScenarios && <option>Loading scenarios...</option>}

            {!loadingScenarios &&
              scenarios.map((scenario) => (
                <option key={scenario.id} value={scenario.id}>
                  {scenario.id} - {scenario.title}
                </option>
              ))}
          </select>
        </div>

        <div className="field-group">
          <label>Current Stage</label>
          <input
            className="visual-input"
            value={currentStage}
            onChange={(event) => setCurrentStage(event.target.value)}
            placeholder="Operational stage"
            readOnly={Boolean(lookupResult?.found)}
          />
        </div>

        <div className="field-group">
          <label>Cargo Priority</label>
          <select
            className="visual-select"
            value={cargoPriority}
            onChange={(event) => {
              setCargoPriority(event.target.value);
              setLookupResult(null);
              resetOutput();
            }}
          >
            {cargoPriorityOptions.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          className="find-btn"
          onClick={handleFindUld}
          disabled={findingUld}
        >
          {findingUld ? "Finding..." : "Find ULD"}
        </button>

        <button
          type="submit"
          className="run-btn"
          disabled={running || loadingScenarios}
        >
          {running ? "Running..." : "Run Playback"}
        </button>
      </form>

      <section className="playback-canvas-card">
        <div className="canvas-top">
          <p className="canvas-label">Recovery Playback Flow</p>
        </div>

        <div className="stage-flow">
          {displayStages.map((stage, index) => {
            const status = stage.status || "pending";
            const linkClass =
              index < playbackIndex
                ? "link-completed"
                : index === playbackIndex
                  ? "link-active"
                  : "";

            return (
              <div className={`stage-cell ${linkClass}`} key={stage.key}>
                <div className={getStageCardClass(status)}>
                  <div className="stage-number">{stage.number}</div>
                  <div className="stage-icon">{stage.icon || "."}</div>
                  <div className="stage-title">{stage.title}</div>
                  <div className="stage-layer">{stage.layer}</div>
                  <div className={`status-pill ${getStatusClass(status)}`}>
                    {statusLabels[status] || status}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="legend-row">
          <span><i className="legend-dot dot-completed" />Completed</span>
          <span><i className="legend-dot dot-active" />In Progress</span>
          <span><i className="legend-dot dot-warning" />Warning</span>
          <span><i className="legend-dot dot-human" />Human Required</span>
          <span><i className="legend-dot dot-pending" />Pending / Not Required</span>
        </div>

        <div className="timeline-strip">
          <p className="timeline-title">Compact Recovery Timeline</p>

          <div className="timeline-items">
            {timelineItems.length === 0 ? (
              <div className="timeline-chip">
                Select a ULD, find it, then run playback.
              </div>
            ) : (
              timelineItems.map((item, index) => (
                <div
                  className={`timeline-chip ${item.status}`}
                  key={`${item.label}-${index}`}
                  title={item.description}
                >
                  {index + 1}. {item.label}
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      <div className="summary-grid">
        <section className="summary-card">
          <h2 className="summary-title">
            <span className="summary-icon">P</span>
            ULD Profile
          </h2>

          {!activeUldContext ? (
            <div className="empty-help">
              Select a ULD and click Find ULD. Dataset profile will appear here.
            </div>
          ) : (
            <div className="mini-field-grid">
              <Field label="ULD ID" value={activeUldContext.uldId} />
              <Field label="Airport" value={activeUldContext.currentAirport} />
              <Field
                label="Route"
                value={`${safeValue(activeUldContext.originAirport)} to ${safeValue(
                  activeUldContext.destinationAirport
                )}`}
              />
              <Field label="Flight" value={activeUldContext.flightNumber} />
              <Field
                label="Tracking Layer"
                value={activeUldContext.technologyLayer}
              />
              <Field label="Status" value={activeUldContext.status} />
              <Field label="Battery" value={`${safeValue(activeUldContext.batteryPct)}%`} />
              <Field
                label="Signal Gap"
                value={`${safeValue(activeUldContext.timeSinceLastSignalHrs)} hrs`}
              />
              <Field
                label="Dwell Time"
                value={`${safeValue(activeUldContext.dwellTimeHrs)} hrs`}
              />
              <Field
                label="NB-IoT Fails"
                value={activeUldContext.nbFailCount}
              />
            </div>
          )}
        </section>

        <section className="summary-card">
          <h2 className="summary-title">
            <span className="summary-icon">!</span>
            Incident Summary
          </h2>

          {!activeDiagnosis ? (
            <div className="empty-help">
              Incident diagnosis will appear after dataset lookup or playback.
            </div>
          ) : (
            <>
              <div className="incident-table">
                <div className="incident-row">
                  <span>Incident Type</span>
                  <strong>{safeValue(activeDiagnosis.incidentType)}</strong>
                </div>

                <div className="incident-row">
                  <span>Severity</span>
                  <strong>
                    <span
                      className={`severity-badge ${
                        normalizeText(activeDiagnosis.severity).includes("critical")
                          ? "critical"
                          : normalizeText(activeDiagnosis.severity).includes("warning")
                            ? "warning"
                            : ""
                      }`}
                    >
                      {safeValue(activeDiagnosis.severity)}
                    </span>
                  </strong>
                </div>

                <div className="incident-row">
                  <span>Selected Scenario</span>
                  <strong>
                    {safeValue(
                      activeDiagnosis.selectedScenarioId ||
                        activeDiagnosis.primaryScenarioId ||
                        selectedScenario?.id
                    )}{" "}
                    - {safeValue(result?.scenario?.title || selectedScenario?.title)}
                  </strong>
                </div>

                <div className="incident-row">
                  <span>Selected By</span>
                  <strong>{safeValue(activeDiagnosis.selectedBy)}</strong>
                </div>

                <div className="incident-row">
                  <span>Confidence</span>
                  <strong>
                    <span className="confidence-badge">
                      {safeValue(activeDiagnosis.confidence)}
                    </span>
                  </strong>
                </div>
              </div>

              <div className="reason-box">
                {activeDiagnosis.reasons?.[0] ||
                  result?.confidence?.reason ||
                  activePlayback.visualMessage}
              </div>
            </>
          )}
        </section>

        <section className="summary-card">
          <h2 className="summary-title">
            <span className="summary-icon">M</span>
            Manager Final Action
          </h2>

          {!result ? (
            <div className="empty-help">
              Run playback to generate the manager action and final recovery decision.
            </div>
          ) : (
            <>
              <div className="action-main">
                <span>Recommended Action</span>
                <strong>{getManagerActionText()}</strong>
              </div>

              <div className="action-main">
                <span>Status</span>
                <strong>
                  <span className="final-status">{getDisplayManagerStatus()}</span>
                </strong>
              </div>

              <div className="action-buttons">
                <button
                  type="button"
                  className="escalate-btn"
                  onClick={handleEscalate}
                >
                  Escalate
                </button>

                <button
                  type="button"
                  className="confirm-btn"
                  onClick={handleConfirmRecovery}
                >
                  {isMonitoringOnly ? "Confirm Monitoring" : "Confirm Recovery"}
                </button>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}

export default RecoverySimulationPage;