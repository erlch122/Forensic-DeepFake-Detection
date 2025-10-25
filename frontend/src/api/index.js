// src/api/index.js
// --- pick up API base from Vite env ---
const RAW_BASE =
  (typeof import.meta !== "undefined" && import.meta.env && (
    import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL
  )) ||
  process.env.REACT_APP_API_URL ||
  process.env.REACT_APP_API_BASE_URL ||
  "";

const BASE_URL = RAW_BASE.replace(/\/+$/, ""); // strip trailing slashes

if (typeof window !== "undefined") {
  console.log("[API] BASE_URL =", BASE_URL || "(empty → same-origin)");
}

function authHeader() {
  const t =
    localStorage.getItem("accessToken") ||
    localStorage.getItem("token") ||
    sessionStorage.getItem("accessToken") ||
    sessionStorage.getItem("token");
  return t ? { Authorization: `Bearer ${t}` } : {};
}

function qs(obj) {
  const s = new URLSearchParams(
    Object.entries(obj || {}).filter(([, v]) => v !== undefined && v !== null && v !== "")
  ).toString();
  return s ? `?${s}` : "";
}

async function api(path, { method = "GET", body, headers = {}, isForm = false } = {}) {
  const h = { ...authHeader(), ...headers };
  if (body && !isForm) h["Content-Type"] = "application/json";

  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: h,
    body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
    credentials: "include",
  });

  if (res.status === 204) return null;

  // ---------- CHANGED: preserve server error details ----------
  if (!res.ok) {
    const ct = res.headers.get("content-type") || "";
    if (ct.includes("application/json")) {
      let data = null;
      try { data = await res.json(); } catch {}
      const message =
        (data && (data.error || data.message)) ||
        res.statusText ||
        `HTTP ${res.status}`;
      const err = new Error(message);
      if (data && typeof data === "object") {
        err.details = data.details; // <-- field-level errors kept
        err.data = data;            // full payload if you want it
      }
      err.status = res.status;
      throw err;
    } else {
      let text = "";
      try { text = await res.text(); } catch {}
      const err = new Error(text || res.statusText || `HTTP ${res.status}`);
      err.status = res.status;
      throw err;
    }
  }
  // ------------------------------------------------------------

  const ct = res.headers.get("content-type") || "";
  return ct.includes("application/json") ? res.json() : res;
}

export const Api = {
  // Quick sanity check endpoint (optional)
  me: () => api("/api/me"),

  // ---- Cases ----
  listCases: async (params = {}) => {
    const data = await api(`/api/cases${qs(params)}`);
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.cases)) return data.cases;
    return [];
  },
  getCase: (caseIdOrUuid) => api(`/api/cases/${encodeURIComponent(caseIdOrUuid)}`),

  // ---- Uploads ----
  uploadImage: ({ caseIdOrUuid, file, description }) => {
    const form = new FormData();
    form.append("image", file);
    form.append("caseId", caseIdOrUuid);
    if (description) form.append("description", description);
    return api("/api/upload", { method: "POST", body: form, isForm: true });
  },
  getUpload: (uploadId) => api(`/api/upload/${encodeURIComponent(uploadId)}`),

  // ---- Reports ----
  generateReport: (uploadId, payload = {}) =>
    api(`/api/reports/generate/${encodeURIComponent(uploadId)}`, { method: "POST", body: payload }),
  downloadReport: (reportId) =>
    fetch(`${BASE_URL}/api/reports/${encodeURIComponent(reportId)}/download`, {
      headers: authHeader(),
      credentials: "include",
    }),

  // ---- Reports per case ----
  listReportsForCase: (caseIdOrUuid) =>
    api(`/api/reports/case/${encodeURIComponent(caseIdOrUuid)}`),

  // ---- History / Dashboard ----
  history: (params = {}) => api(`/api/history${qs(params)}`),
  historyStats: () => api("/api/history/stats"),

  // ===== Admin: Users =====
  adminListUsers: (params = {}) =>
    api(`/api/auth/users${qs(params)}`),

  adminCreateUser: (payload) =>
    api(`/api/auth/admin/create-user`, { method: "POST", body: payload }),

  adminUpdateUser: (userId, payload) =>
    api(`/api/auth/users/${encodeURIComponent(userId)}`, { method: "PUT", body: payload }),

  adminDeleteUser: (userId) =>
    api(`/api/auth/users/${encodeURIComponent(userId)}`, { method: "DELETE" }),

  adminResetPassword: (userId, newPassword) =>
    api(`/api/auth/admin/reset-password/${encodeURIComponent(userId)}`, {
      method: "POST",
      body: { newPassword },
    }),

  adminStats: () => api(`/api/auth/admin/stats`),
};

export default Api;


