const fs = require("fs");
const path = require("path");
const nodemailer = require("nodemailer");

// Security control 5: approved and delivered reports are written to a
// persistent log file so the audit trail survives a server restart.
const LOG_DIR = path.join(__dirname, "../../logs");
const LOG_FILE = path.join(LOG_DIR, "email-action-log.jsonl");

function loadEmailActionLog() {
  try {
    if (!fs.existsSync(LOG_FILE)) return [];
    return fs
      .readFileSync(LOG_FILE, "utf8")
      .split("\n")
      .filter(Boolean)
      .map((line) => {
        try {
          return JSON.parse(line);
        } catch (error) {
          return null;
        }
      })
      .filter(Boolean)
      .reverse();
  } catch (error) {
    console.error("Could not read email action log:", error.message);
    return [];
  }
}

function persistLogEntry(entry) {
  try {
    fs.mkdirSync(LOG_DIR, { recursive: true });
    fs.appendFileSync(LOG_FILE, `${JSON.stringify(entry)}\n`, "utf8");
  } catch (error) {
    console.error("Could not write email action log:", error.message);
  }
}

const emailActionLog = loadEmailActionLog();

// Security control 6: recipients must belong to a configured domain.
// Set ALLOWED_EMAIL_DOMAINS in .env as a comma-separated list, e.g. "example.com,nknu.edu.tw".
function getAllowedDomains() {
  return String(process.env.ALLOWED_EMAIL_DOMAINS || "")
    .split(",")
    .map((domain) => domain.trim().toLowerCase())
    .filter(Boolean);
}

function isAllowedRecipientDomain(email = "") {
  const allowedDomains = getAllowedDomains();
  if (allowedDomains.length === 0) return false;
  const domain = String(email).trim().toLowerCase().split("@")[1] || "";
  return allowedDomains.includes(domain);
}

function toText(value, fallback = "Unknown") {
  if (value === undefined || value === null || value === "") return fallback;
  return String(value);
}

function escapeHtml(value = "") {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function sanitizeFileName(value = "report") {
  return String(value)
    .replace(/[^a-z0-9_-]+/gi, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 80);
}

function isValidEmail(email = "") {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email).trim());
}

function assertEmailConfig() {
  if (!process.env.AGENT_EMAIL_USER || !process.env.AGENT_EMAIL_APP_PASSWORD) {
    const error = new Error(
      "Agent email is not configured. Check AGENT_EMAIL_USER and AGENT_EMAIL_APP_PASSWORD in backend .env."
    );
    error.statusCode = 500;
    throw error;
  }
}

function createTransporter() {
  assertEmailConfig();

  return nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: process.env.AGENT_EMAIL_USER,
      pass: process.env.AGENT_EMAIL_APP_PASSWORD,
    },
  });
}

function listToHtml(items = []) {
  if (!Array.isArray(items) || items.length === 0) {
    return "<li>No item available.</li>";
  }

  return items
    .slice(0, 12)
    .map((item) => `<li>${escapeHtml(item)}</li>`)
    .join("");
}

function getReusableSupply(forecastContext = {}) {
  if (forecastContext.projectedReusableSupply !== undefined) {
    return forecastContext.projectedReusableSupply;
  }

  if (forecastContext.safeReusableSupply !== undefined) {
    return forecastContext.safeReusableSupply;
  }

  if (forecastContext.reusableSupply !== undefined) {
    return forecastContext.reusableSupply;
  }

  return "N/A";
}

function buildEmailSubject(uld, report) {
  const priority = toText(report?.priority, "REVIEW");
  const uldId = toText(uld?.id, "Unknown-ULD");

  return `[${priority}] ULD Investigation Report - ${uldId}`;
}

function buildAttachmentFileName(uld, report) {
  const uldId = sanitizeFileName(toText(uld?.id, "Unknown_ULD"));
  const priority = sanitizeFileName(toText(report?.priority, "Review"));
  const date = new Date().toISOString().slice(0, 10);

  return `ULD_Investigation_Report_${uldId}_${priority}_${date}.doc`;
}

function buildShortEmailText({ uld, report, approvedBy }) {
  return `
Dear Manager,

Please find attached the ULD investigation report prepared for review.

ULD ID: ${toText(uld?.id)}
Record ID: ${toText(uld?.recordId)}
Priority: ${toText(report?.priority)}
Recommended Action: ${toText(report?.finalHumanAction)}
Approved By: ${toText(approvedBy)}

The full report is attached as a document file.

Regards,
${toText(approvedBy, "Manager")}
`.trim();
}

function buildShortEmailHtml({ uld, report, approvedBy }) {
  return `
  <div style="font-family: Arial, sans-serif; color: #111111; line-height: 1.5; max-width: 680px;">
    <p>Dear Manager,</p>

    <p>Please find attached the ULD investigation report prepared for review.</p>

    <table style="width: 100%; border-collapse: collapse; font-size: 14px; margin: 12px 0;">
      <tr>
        <td style="border: 1px solid #cccccc; padding: 8px; font-weight: bold;">ULD ID</td>
        <td style="border: 1px solid #cccccc; padding: 8px;">${escapeHtml(toText(uld?.id))}</td>
      </tr>
      <tr>
        <td style="border: 1px solid #cccccc; padding: 8px; font-weight: bold;">Record ID</td>
        <td style="border: 1px solid #cccccc; padding: 8px;">${escapeHtml(toText(uld?.recordId))}</td>
      </tr>
      <tr>
        <td style="border: 1px solid #cccccc; padding: 8px; font-weight: bold;">Priority</td>
        <td style="border: 1px solid #cccccc; padding: 8px;">${escapeHtml(toText(report?.priority))}</td>
      </tr>
      <tr>
        <td style="border: 1px solid #cccccc; padding: 8px; font-weight: bold;">Recommended Action</td>
        <td style="border: 1px solid #cccccc; padding: 8px;">${escapeHtml(toText(report?.finalHumanAction))}</td>
      </tr>
      <tr>
        <td style="border: 1px solid #cccccc; padding: 8px; font-weight: bold;">Approved By</td>
        <td style="border: 1px solid #cccccc; padding: 8px;">${escapeHtml(toText(approvedBy))}</td>
      </tr>
    </table>

    <p>The full report is attached as a document file.</p>

    <p>Regards,<br/>${escapeHtml(toText(approvedBy, "Manager"))}</p>
  </div>
  `;
}

function buildReportDocumentHtml({ uld, forecastContext, report, approvedBy }) {
  const generatedAt = new Date().toLocaleString();

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>ULD Investigation Report</title>
  <style>
    body {
      font-family: "Times New Roman", serif;
      color: #000000;
      line-height: 1.45;
      font-size: 12pt;
    }

    h1 {
      font-size: 20pt;
      margin-bottom: 6px;
      color: #000000;
      text-align: center;
    }

    h2 {
      font-size: 15pt;
      margin-top: 20px;
      margin-bottom: 8px;
      color: #000000;
      border-bottom: 1px solid #000000;
      padding-bottom: 4px;
    }

    p {
      margin: 6px 0;
    }

    table {
      border-collapse: collapse;
      width: 100%;
      margin-top: 8px;
      margin-bottom: 12px;
    }

    th, td {
      border: 1px solid #000000;
      padding: 7px;
      vertical-align: top;
      font-size: 11pt;
      color: #000000;
    }

    th {
      background: #ffffff;
      font-weight: bold;
      width: 32%;
    }

    ul {
      margin-top: 6px;
      margin-bottom: 10px;
    }

    li {
      margin-bottom: 4px;
    }

    .meta {
      text-align: center;
      margin-bottom: 18px;
      font-size: 11pt;
    }

    .signature {
      margin-top: 28px;
      border-top: 1px solid #000000;
      padding-top: 10px;
    }
  </style>
</head>

<body>
  <h1>ULD AI Agent Investigation Report</h1>

  <div class="meta">
    <p><strong>Generated At:</strong> ${escapeHtml(generatedAt)}</p>
    <p><strong>Approved By:</strong> ${escapeHtml(toText(approvedBy, "Manager"))}</p>
  </div>

  <h2>1. Executive Summary</h2>
  <p>${escapeHtml(toText(report.caseSummary, "No case summary available."))}</p>

  <h2>2. Priority Assessment</h2>
  <table>
    <tr>
      <th>Priority</th>
      <td>${escapeHtml(toText(report.priority))}</td>
    </tr>
    <tr>
      <th>Confidence</th>
      <td>${escapeHtml(toText(report.confidence))}</td>
    </tr>
    <tr>
      <th>Recommended Human Action</th>
      <td>${escapeHtml(toText(report.finalHumanAction))}</td>
    </tr>
  </table>

  <h2>3. Selected ULD Case</h2>
  <table>
    <tr>
      <th>ULD ID</th>
      <td>${escapeHtml(toText(uld.id))}</td>
    </tr>
    <tr>
      <th>Record ID</th>
      <td>${escapeHtml(toText(uld.recordId))}</td>
    </tr>
    <tr>
      <th>Status</th>
      <td>${escapeHtml(toText(uld.status))}</td>
    </tr>
    <tr>
      <th>Alert Type</th>
      <td>${escapeHtml(toText(uld.alertType))}</td>
    </tr>
    <tr>
      <th>Current Airport</th>
      <td>${escapeHtml(toText(uld.currentAirport))}</td>
    </tr>
    <tr>
      <th>Current Location</th>
      <td>${escapeHtml(toText(uld.currentCity))}, ${escapeHtml(toText(uld.currentCountry))}</td>
    </tr>
    <tr>
      <th>Route</th>
      <td>${escapeHtml(toText(uld.originAirport))} → ${escapeHtml(toText(uld.destinationAirport))}</td>
    </tr>
    <tr>
      <th>Flight Number</th>
      <td>${escapeHtml(toText(uld.flightNumber))}</td>
    </tr>
    <tr>
      <th>Technology Layer</th>
      <td>${escapeHtml(toText(uld.technologyLayer))}</td>
    </tr>
  </table>

  <h2>4. Operational Indicators</h2>
  <table>
    <tr>
      <th>Battery</th>
      <td>${escapeHtml(toText(uld.batteryPct))}%</td>
    </tr>
    <tr>
      <th>Dwell Time</th>
      <td>${escapeHtml(toText(uld.dwellTimeHrs))} hours</td>
    </tr>
    <tr>
      <th>Visibility Gap</th>
      <td>${escapeHtml(toText(uld.timeSinceLastSignalHrs))} hours since last signal</td>
    </tr>
    <tr>
      <th>Route Deviation Score</th>
      <td>${escapeHtml(toText(uld.routeDeviationScore))}</td>
    </tr>
    <tr>
      <th>NB-IoT Failure Count</th>
      <td>${escapeHtml(toText(uld.nbFailCount))}</td>
    </tr>
    <tr>
      <th>Satellite Fallback</th>
      <td>${Number(uld.satelliteTriggered) === 1 ? "Triggered" : "Not Triggered"}</td>
    </tr>
  </table>

  <h2>5. Agent Checked Items</h2>
  <ul>
    ${listToHtml(report.checkedItems)}
  </ul>

  <h2>6. Risk Reasons</h2>
  <ul>
    ${listToHtml(report.riskReasons)}
  </ul>

  <h2>7. Operational Context</h2>
  <ul>
    ${listToHtml(report.operationalContext)}
  </ul>

  <h2>8. Recommended Human Actions</h2>
  <ul>
    ${listToHtml(report.recommendedActions)}
  </ul>

  <h2>9. Airport Forecast Context</h2>
  <table>
    <tr>
      <th>Airport</th>
      <td>${escapeHtml(toText(forecastContext?.airport, "N/A"))}</td>
    </tr>
    <tr>
      <th>Forecast Risk</th>
      <td>${escapeHtml(toText(forecastContext?.forecastRisk, "N/A"))}</td>
    </tr>
    <tr>
      <th>Predicted Shortage</th>
      <td>${escapeHtml(toText(forecastContext?.predictedShortage, "N/A"))}</td>
    </tr>
    <tr>
      <th>Reusable Supply</th>
      <td>${escapeHtml(toText(getReusableSupply(forecastContext), "N/A"))}</td>
    </tr>
  </table>

  <h2>10. Manager Action Package</h2>
  <p>
    The manager assigns this ULD case to the responsible station operator or equipment controller.
    The assigned operator verifies the evidence and takes the required recovery, route verification,
    connectivity review, physical inspection, or escalation action.
  </p>

  <div class="signature">
    <p><strong>Prepared / Approved By:</strong> ${escapeHtml(toText(approvedBy, "Manager"))}</p>
  </div>
</body>
</html>
`;
}

async function sendAiAgentReportEmail({ to, investigation, approvedBy = "Manager" }) {
  const recipient = String(to || "").trim();

  if (!isValidEmail(recipient)) {
    const error = new Error("A valid recipient email is required.");
    error.statusCode = 400;
    throw error;
  }

  if (!isAllowedRecipientDomain(recipient)) {
    const error = new Error(
      "Recipient domain is not on the allowlist. Add it to ALLOWED_EMAIL_DOMAINS in backend/.env."
    );
    error.statusCode = 403;
    throw error;
  }

  if (!investigation?.uld || !investigation?.report) {
    const error = new Error("Investigation data is required before sending email.");
    error.statusCode = 400;
    throw error;
  }

  const transporter = createTransporter();

  const uld = investigation.uld;
  const report = investigation.report;
  const forecastContext = investigation.forecastContext || null;

  const subject = buildEmailSubject(uld, report);
  const attachmentFileName = buildAttachmentFileName(uld, report);

  const reportDocumentHtml = buildReportDocumentHtml({
    uld,
    forecastContext,
    report,
    approvedBy,
  });

  const mailOptions = {
    from: `"${process.env.AGENT_EMAIL_FROM_NAME || "ULD AI Agent Demo"}" <${process.env.AGENT_EMAIL_USER}>`,
    to: recipient,
    subject,
    text: buildShortEmailText({
      uld,
      report,
      approvedBy,
    }),
    html: buildShortEmailHtml({
      uld,
      report,
      approvedBy,
    }),
    attachments: [
      {
        filename: attachmentFileName,
        content: Buffer.from(reportDocumentHtml, "utf8"),
        contentType: "application/msword; charset=utf-8",
      },
    ],
  };

  const info = await transporter.sendMail(mailOptions);

  const logEntry = {
    id: `EMAIL-${Date.now()}`,
    status: "SENT",
    uldId: uld.id,
    recordId: uld.recordId,
    recipient,
    subject,
    approvedBy,
    provider: "gmail-smtp",
    attachmentFileName,
    messageId: info.messageId,
    sentAt: new Date().toISOString(),
  };

  emailActionLog.unshift(logEntry);
  persistLogEntry(logEntry);

  return {
    success: true,
    message: "AI Agent report email sent successfully with document attachment.",
    logEntry,
  };
}

function getAiAgentEmailActionLog() {
  return {
    success: true,
    count: emailActionLog.length,
    data: emailActionLog.slice(0, 50),
  };
}

module.exports = {
  sendAiAgentReportEmail,
  getAiAgentEmailActionLog,
};