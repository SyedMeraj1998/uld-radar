const dotenv = require("dotenv");
dotenv.config();

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");

const datasetRoutes = require("./routes/datasetRoutes");
const aiAgentRoutes = require("./routes/aiAgentRoutes");
const recoveryRoutes = require("./routes/recoveryRoutes");

const app = express();

const PORT = process.env.PORT || 5000;

// Security control 1: standard security headers.
app.use(helmet());

// Security control 2: cross-origin requests limited to the frontend dev origins.
const DEFAULT_ALLOWED_ORIGINS = ["http://localhost:5173", "http://localhost:3000"];
const allowedOrigins = process.env.CORS_ALLOWED_ORIGINS
  ? process.env.CORS_ALLOWED_ORIGINS.split(",").map((origin) => origin.trim())
  : DEFAULT_ALLOWED_ORIGINS;

app.use(
  cors({
    origin(origin, callback) {
      // Requests without an Origin header (curl, server-to-server) are allowed.
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error("Origin not allowed by CORS policy."));
    },
  })
);

app.use(express.json({ limit: "2mb" }));

// Security control 3: rate limiting for general API traffic.
const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 300,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { success: false, message: "Too many requests. Please try again shortly." },
});

app.use("/api", apiLimiter);

app.get("/", (req, res) => {
  res.json({
    message: "ULD Hybrid Tracking Backend API is running",
    status: "online",
    architecture:
      "RFID -> BLE -> NB-IoT -> Iridium -> Rule Engine -> AI Agent -> Human Review -> ONE Record",
    modules: {
      dataset: "enabled",
      aiAgent: "enabled",
      recoveryEngine: "enabled",
    },
    aiAgent: {
      provider: process.env.AI_AGENT_PROVIDER || "gemini",
      model: process.env.AI_AGENT_MODEL || "gemini-2.5-flash",
      status: process.env.GEMINI_API_KEY
        ? "configured"
        : "fallback_mode_no_api_key",
    },
  });
});

app.get("/api/health", (req, res) => {
  res.json({
    status: "healthy",
    service: "ULD Tracking System",
    timestamp: new Date().toISOString(),
    modules: {
      dataset: "running",
      aiAgent: "running",
      recoveryEngine: "running",
    },
    aiAgent: {
      provider: process.env.AI_AGENT_PROVIDER || "gemini",
      model: process.env.AI_AGENT_MODEL || "gemini-2.5-flash",
      geminiKeyConfigured: Boolean(process.env.GEMINI_API_KEY),
    },
  });
});

app.use("/api/dataset", datasetRoutes);
app.use("/api/ai-agent", aiAgentRoutes);
app.use("/api/recovery", recoveryRoutes);

// CORS rejections and other unhandled errors return a generic message.
app.use((error, req, res, next) => {
  if (error && error.message === "Origin not allowed by CORS policy.") {
    return res.status(403).json({ success: false, message: error.message });
  }
  console.error("Unhandled server error:", error);
  return res.status(500).json({ success: false, message: "Internal server error." });
});

app.listen(PORT, () => {
  console.log(`ULD Tracking Backend running on http://localhost:${PORT}`);
  console.log(
    `AI Agent Provider: ${process.env.AI_AGENT_PROVIDER || "gemini"} | Model: ${
      process.env.AI_AGENT_MODEL || "gemini-2.5-flash"
    }`
  );
  console.log(`CORS allowed origins: ${allowedOrigins.join(", ")}`);
  console.log("Recovery Engine route enabled at /api/recovery");
});
