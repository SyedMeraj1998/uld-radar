// backend/src/routes/recoveryRoutes.js

const express = require("express");

const {
  getRecoveryScenarios,
  getRecoveryScenarioById,
  analyzeRecoveryScenario,
  findUldForRecovery,
  analyzeDatasetConnectedRecovery,
  getRecoveryUldOptions,
} = require("../services/recoveryEngine");

const router = express.Router();

router.get("/health", (req, res) => {
  res.json({
    success: true,
    service: "Dataset-Connected ULD Recovery Engine",
    status: "running",
    modes: [
      "manual_scenario_simulation",
      "dataset_connected_incident_recovery",
      "visual_recovery_playback",
    ],
    timestamp: new Date().toISOString(),
  });
});

router.get("/scenarios", (req, res) => {
  try {
    const scenarios = getRecoveryScenarios();

    res.json({
      success: true,
      count: scenarios.length,
      scenarios,
    });
  } catch (error) {
    console.error("Recovery scenarios error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to load recovery scenarios.",
      error: error.message,
    });
  }
});

router.get("/scenarios/:scenarioId", (req, res) => {
  try {
    const { scenarioId } = req.params;
    const scenario = getRecoveryScenarioById(scenarioId);

    if (!scenario) {
      return res.status(404).json({
        success: false,
        message: `Recovery scenario '${scenarioId}' was not found.`,
      });
    }

    res.json({
      success: true,
      scenario,
    });
  } catch (error) {
    console.error("Recovery scenario detail error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to load recovery scenario detail.",
      error: error.message,
    });
  }
});

router.get("/uld-options", async (req, res) => {
  try {
    const status = req.query.status || "recovery";
    const limit = req.query.limit || 300;
    const cargoPriority = req.query.cargoPriority || "Normal";

    const result = await getRecoveryUldOptions({
      status,
      limit,
      cargoPriority,
    });

    res.json(result);
  } catch (error) {
    console.error("Recovery ULD options error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to load recovery ULD options.",
      error: error.message,
    });
  }
});

router.get("/uld/:uldId", async (req, res) => {
  try {
    const { uldId } = req.params;
    const cargoPriority = req.query.cargoPriority || "Normal";

    const result = await findUldForRecovery(uldId, cargoPriority);

    if (!result.success) {
      return res.status(400).json(result);
    }

    res.json(result);
  } catch (error) {
    console.error("Recovery ULD lookup error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to find ULD for recovery.",
      error: error.message,
    });
  }
});

router.post("/analyze", async (req, res) => {
  try {
    const useDataset = Boolean(req.body.useDataset);

    const result = useDataset
      ? await analyzeDatasetConnectedRecovery(req.body)
      : analyzeRecoveryScenario(req.body);

    if (!result.success) {
      return res.status(400).json(result);
    }

    res.json(result);
  } catch (error) {
    console.error("Recovery analyze error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to analyze recovery scenario.",
      error: error.message,
    });
  }
});

module.exports = router;