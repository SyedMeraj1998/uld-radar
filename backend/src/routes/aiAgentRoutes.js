const express = require("express");
const rateLimit = require("express-rate-limit");
const {
  investigateUldCase,
  getSystemSummaryReport,
} = require("../services/aiAgentService");

const { getPriorityQueue } = require("../services/aiAgentPriorityService");
const { getMissionQueue } = require("../services/aiAgentMissionService");

const {
  sendAiAgentReportEmail,
  getAiAgentEmailActionLog,
} = require("../services/aiAgentEmailService");

const router = express.Router();

// Security control 3 (email): cap report dispatch at 20 requests per 15 minutes.
const emailLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { success: false, message: "Email limit reached. Please try again later." },
});

router.post("/investigate", async (req, res) => {
  try {
    const result = await investigateUldCase(req.body);
    res.json(result);
  } catch (error) {
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "AI Agent investigation failed.",
    });
  }
});

router.post("/email-report", emailLimiter, async (req, res) => {
  try {
    const { to, approvedBy } = req.body || {};

    const investigation = await investigateUldCase(req.body || {});

    const result = await sendAiAgentReportEmail({
      to,
      investigation,
      approvedBy: approvedBy || "Manager",
    });

    res.json({
      ...result,
      investigation: {
        uld: investigation.uld,
        report: investigation.report,
        forecastContext: investigation.forecastContext,
      },
    });
  } catch (error) {
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "AI Agent email report failed.",
    });
  }
});

router.get("/email-action-log", async (req, res) => {
  try {
    const result = getAiAgentEmailActionLog();
    res.json(result);
  } catch (error) {
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "AI Agent email action log failed.",
    });
  }
});

router.get("/system-summary", async (req, res) => {
  try {
    const result = await getSystemSummaryReport();
    res.json(result);
  } catch (error) {
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "AI Agent system summary failed.",
    });
  }
});

router.get("/priority-queue", async (req, res) => {
  try {
    const result = await getPriorityQueue({
      limit: req.query.limit,
    });

    res.json(result);
  } catch (error) {
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "AI Agent priority queue failed.",
    });
  }
});

router.get("/mission-queue", async (req, res) => {
  try {
    const result = await getMissionQueue({
      limit: req.query.limit,
      priorityLimit: req.query.priorityLimit,
    });

    res.json(result);
  } catch (error) {
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "AI Agent mission queue failed.",
    });
  }
});

module.exports = router;