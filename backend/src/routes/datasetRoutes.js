const express = require("express");

const {
  loadDataset,
  getCachedULDs,
  getSummary
} = require("../services/datasetService");

const {
  buildAirportDemandForecast
} = require("../services/mlForecastService");

const {
  buildMlTrainingDataset
} = require("../services/mlDatasetService");

const router = express.Router();

function applyLimit(data, limitQuery, defaultLimit = 500) {
  if (String(limitQuery).toLowerCase() === "all") {
    return data;
  }

  const limit = Number(limitQuery);

  if (Number.isFinite(limit) && limit > 0) {
    return data.slice(0, limit);
  }

  return data.slice(0, defaultLimit);
}

function safeNumber(value, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function buildSimpleForecast(rows) {
  const totalULDs = rows.length;

  const reusableULDs = rows.filter((u) => {
    return (
      u.isReusable === true ||
      u.reusable === true ||
      u.uldLifecycleStatus === "Reusable" ||
      u.uldLoadStatus === "Empty"
    );
  }).length;

  const assignedToFlight = rows.filter((u) => {
    return u.flightNumber || u.assignedToFlight === 1 || u.assignedToFlight === true;
  }).length;

  const nextTurnDemand = rows.filter((u) => {
    const stage = String(u.uldLoadStatus || "").toLowerCase();

    return (
      stage.includes("assigned") ||
      stage.includes("loaded") ||
      stage.includes("transit")
    );
  }).length;

  const criticalAlerts = rows.filter((u) => u.status === "Critical").length;

  const projectedReusableSupply = Math.max(
    0,
    reusableULDs - Math.round(criticalAlerts * 0.35)
  );

  const estimatedNextTurnDemand = Math.max(
    nextTurnDemand,
    Math.round(assignedToFlight * 0.4)
  );

  const predictedShortage = Math.max(
    0,
    estimatedNextTurnDemand - projectedReusableSupply
  );

  const predictedSurplus = Math.max(
    0,
    projectedReusableSupply - estimatedNextTurnDemand
  );

  let forecastRisk = "Low";

  if (predictedShortage > 1000) {
    forecastRisk = "High";
  } else if (predictedShortage > 300) {
    forecastRisk = "Medium";
  }

  return [
    {
      totalULDs,
      projectedReusableSupply,
      estimatedNextTurnDemand,
      predictedShortage,
      predictedSurplus,
      criticalAlerts,
      forecastRisk,
      recommendation:
        "Prioritize recovery of reusable ULDs and monitor high-risk units before next-turn assignment."
    }
  ];
}

router.get("/load", async (req, res) => {
  try {
    const rows = await loadDataset();

    res.json({
      success: true,
      message: "Dataset loaded successfully",
      count: rows.length,
      summary: getSummary(rows)
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to load dataset",
      error: error.message
    });
  }
});

router.get("/ulds", (req, res) => {
  try {
    const rows = getCachedULDs();

    const status = req.query.status;
    const technology = req.query.technology;
    const destination = req.query.destination;
    const stage = req.query.stage;
    const search = req.query.search;
    const limit = req.query.limit;

    let filtered = rows;

    if (status && status !== "All") {
      filtered = filtered.filter((u) =>
        String(u.status || "")
          .toLowerCase()
          .includes(String(status).toLowerCase())
      );
    }

    if (technology && technology !== "All") {
      filtered = filtered.filter((u) =>
        String(u.technologyLayer || "")
          .toLowerCase()
          .includes(String(technology).toLowerCase())
      );
    }

    if (destination && destination !== "All") {
      filtered = filtered.filter((u) =>
        String(u.destinationAirport || "")
          .toLowerCase()
          .includes(String(destination).toLowerCase())
      );
    }

    if (stage && stage !== "All") {
      filtered = filtered.filter((u) =>
        String(u.uldLoadStatus || "")
          .toLowerCase()
          .includes(String(stage).toLowerCase())
      );
    }

    if (search) {
      const normalizedSearch = String(search).toLowerCase();

      filtered = filtered.filter((u) => {
        const route = `${u.originAirport || ""}-${u.destinationAirport || ""}`;

        return (
          String(u.id || "").toLowerCase().includes(normalizedSearch) ||
          String(u.recordId || "").toLowerCase().includes(normalizedSearch) ||
          String(u.flightNumber || "").toLowerCase().includes(normalizedSearch) ||
          String(u.currentAirport || "").toLowerCase().includes(normalizedSearch) ||
          String(u.destinationAirport || "").toLowerCase().includes(normalizedSearch) ||
          String(route).toLowerCase().includes(normalizedSearch)
        );
      });
    }

    const limitedData = applyLimit(filtered, limit, 500);

    res.json({
      success: true,
      count: filtered.length,
      returned: limitedData.length,
      data: limitedData
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch ULD records",
      error: error.message
    });
  }
});

router.get("/summary", (req, res) => {
  try {
    const rows = getCachedULDs();

    res.json({
      success: true,
      summary: getSummary(rows)
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to build dataset summary",
      error: error.message
    });
  }
});

router.get("/alerts", (req, res) => {
  try {
    const rows = getCachedULDs();

    const status = req.query.status;
    const technology = req.query.technology;
    const destination = req.query.destination;
    const search = req.query.search;
    const limit = req.query.limit;

    let alerts = rows.filter(
      (u) => u.status === "Critical" || u.status === "Operational Warning"
    );

    if (status && status !== "All") {
      alerts = alerts.filter((u) =>
        String(u.status || "")
          .toLowerCase()
          .includes(String(status).toLowerCase())
      );
    }

    if (technology && technology !== "All") {
      alerts = alerts.filter((u) =>
        String(u.technologyLayer || "")
          .toLowerCase()
          .includes(String(technology).toLowerCase())
      );
    }

    if (destination && destination !== "All") {
      alerts = alerts.filter((u) =>
        String(u.destinationAirport || "")
          .toLowerCase()
          .includes(String(destination).toLowerCase())
      );
    }

    if (search) {
      const normalizedSearch = String(search).toLowerCase();

      alerts = alerts.filter((u) => {
        const route = `${u.originAirport || ""}-${u.destinationAirport || ""}`;

        return (
          String(u.id || "").toLowerCase().includes(normalizedSearch) ||
          String(u.recordId || "").toLowerCase().includes(normalizedSearch) ||
          String(u.flightNumber || "").toLowerCase().includes(normalizedSearch) ||
          String(u.currentAirport || "").toLowerCase().includes(normalizedSearch) ||
          String(u.destinationAirport || "").toLowerCase().includes(normalizedSearch) ||
          String(route).toLowerCase().includes(normalizedSearch)
        );
      });
    }

    const fullCounts = {
      totalAlerts: alerts.length,
      criticalAlerts: alerts.filter((u) => u.status === "Critical").length,
      operationalWarnings: alerts.filter((u) => u.status === "Operational Warning").length,
      satelliteTriggered: alerts.filter((u) => safeNumber(u.satelliteTriggered) === 1).length
    };

    const limitedData = applyLimit(alerts, limit, 500);

    res.json({
      success: true,
      count: alerts.length,
      returned: limitedData.length,
      fullCounts,
      note:
        "Satellite triggered alerts are a subset of total alerts and should not be added separately to total alert count.",
      data: limitedData
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch alerts",
      error: error.message
    });
  }
});

router.get("/forecast", (req, res) => {
  try {
    const rows = getCachedULDs();
    const forecast = buildSimpleForecast(rows);

    res.json({
      success: true,
      count: forecast.length,
      data: forecast
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to build forecast",
      error: error.message
    });
  }
});

router.get("/ml-training-data", (req, res) => {
  try {
    const rows = getCachedULDs();
    const trainingData = buildMlTrainingDataset(rows);

    res.json({
      success: true,
      count: trainingData.length,
      note:
        "ML training labels are generated from operational simulation because real historical future-demand labels are not available.",
      data: trainingData
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to build ML training dataset",
      error: error.message
    });
  }
});

router.get("/forecast/airport-demand-ml", (req, res) => {
  try {
    const rows = getCachedULDs();
    const forecast = buildAirportDemandForecast(rows);

    res.json(forecast);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to build ML airport demand forecast",
      error: error.message
    });
  }
});

module.exports = router;