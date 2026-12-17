const API = "/api/v1";

// One function for every call to the backend
async function apiRequest(path, options = {}) {
  const { headers, ...rest } = options;
  const response = await fetch(API + path, {
    ...rest,
    headers: { "Content-Type": "application/json", ...(headers || {}) }
  });
  const body = await response.json();
  if (!body.success) {
    const error = new Error(body.error.message);
    error.code = body.error.code;
    throw error;
  }
  return body.data;
}

// Unique key for safe retries (Idempotency-Key header)
function newKey() {
  return (crypto.randomUUID && crypto.randomUUID()) || `${Date.now()}-${Math.random()}`;
}

// Shows "MongoDB connected" in the navbar
async function checkConnection() {
  const badge = document.getElementById("connectionStatus");
  try {
    const health = await apiRequest("/health");
    const connected = health.db === "connected";
    badge.textContent = connected ? "MongoDB connected" : "Database disconnected";
    badge.className = "badge ms-2 " + (connected ? "text-bg-success" : "text-bg-danger");
  } catch (error) {
    badge.textContent = "Server offline";
    badge.className = "badge ms-2 text-bg-danger";
  }
}