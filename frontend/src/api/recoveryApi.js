// frontend/src/api/recoveryApi.js

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:5000";

async function handleResponse(response) {
  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      data?.message ||
      data?.error ||
      `Request failed with status ${response.status}`;

    throw new Error(message);
  }

  return data;
}

export async function getRecoveryHealth() {
  const response = await fetch(`${API_BASE_URL}/api/recovery/health`);
  return handleResponse(response);
}

export async function getRecoveryScenarios() {
  const response = await fetch(`${API_BASE_URL}/api/recovery/scenarios`);
  return handleResponse(response);
}

export async function getRecoveryScenarioDetail(scenarioId) {
  const encodedScenarioId = encodeURIComponent(scenarioId);

  const response = await fetch(
    `${API_BASE_URL}/api/recovery/scenarios/${encodedScenarioId}`
  );

  return handleResponse(response);
}

export async function getRecoveryUldOptions({
  status = "recovery",
  limit = 300,
  cargoPriority = "Normal",
} = {}) {
  const params = new URLSearchParams();

  params.set("status", status);
  params.set("limit", String(limit));
  params.set("cargoPriority", cargoPriority);

  const response = await fetch(
    `${API_BASE_URL}/api/recovery/uld-options?${params.toString()}`
  );

  return handleResponse(response);
}

export async function findRecoveryUld(uldId, cargoPriority = "Normal") {
  const encodedUldId = encodeURIComponent(uldId);
  const params = new URLSearchParams();

  if (cargoPriority) {
    params.set("cargoPriority", cargoPriority);
  }

  const response = await fetch(
    `${API_BASE_URL}/api/recovery/uld/${encodedUldId}?${params.toString()}`
  );

  return handleResponse(response);
}

export async function analyzeRecoveryScenario(payload) {
  const response = await fetch(`${API_BASE_URL}/api/recovery/analyze`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  return handleResponse(response);
}