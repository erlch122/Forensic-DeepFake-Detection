// src/api/index.js
const BASE_URL = process.env.REACT_APP_API_URL || "";

if (typeof window !== "undefined") {
  console.log("[API] BASE_URL =", BASE_URL || "(empty → same-origin)"); // one-time debug
}

function authHeader() {
  const h = {};
  const t = localStorage.getItem("accessToken");          // <-- ensure your Login stores under "token"
  if (t) h["Authorization"] = `Bearer ${t}`;
  return h;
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

  if (!res.ok) {
    let msg = res.statusText;
    try {
      const j = await res.json();
      msg = j?.error || j?.message || msg;
    } catch {
      const txt = await res.text().catch(() => "");
      if (txt) msg = txt;
    }
    throw new Error(msg || `HTTP ${res.status}`);
  }

  const ct = res.headers.get("content-type") || "";
  return ct.includes("application/json") ? res.json() : res;
}

export const Api = {
  // Quick sanity check endpoint (optional, if you added it on backend)
  me: () => api("/api/me"),

  // ---- Cases ----
  // Always return a plain array to the caller
  listCases: async (params = {}) => {
    const data = await api(`/api/cases${qs(params)}`);
    // unwrap the envelope if present
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.cases)) return data.cases;
    return [];
  },
  getCase: (caseId) => api(`/api/cases/${encodeURIComponent(caseId)}`),

  // ---- Uploads ----
  uploadImage: ({ caseId, file, description }) => {
    const form = new FormData();
    form.append("image", file);
    form.append("caseId", caseId);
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
  listReportsForCase: (caseId) =>
    api(`/api/reports/case/${encodeURIComponent(caseId)}`),

  // ---- History / Dashboard ----
  history: (params = {}) => api(`/api/history${qs(params)}`),
  historyStats: () => api("/api/history/stats"),

  analyzeMetadata: (uploadId) =>
  api(`/api/metadata/analyze/${encodeURIComponent(uploadId)}`, { method: "POST" }),

  analyzeNonescape: (uploadId) =>
    api(`/api/nonescape/analyze/${encodeURIComponent(uploadId)}`, { method: "POST" }),

  analyzeTrufor: (uploadId) =>
    api(`/api/trufor/analyze/${encodeURIComponent(uploadId)}`, { method: "POST" }),

  // ---- Analyses: fetch results ----
  getMetadataResults: (uploadId) =>
    api(`/api/metadata/results/${encodeURIComponent(uploadId)}`),

  getNonescapeResults: (uploadId) =>
    api(`/api/nonescape/results/${encodeURIComponent(uploadId)}`),

  getTruforResults: (uploadId) =>
    api(`/api/trufor/results/${encodeURIComponent(uploadId)}`),

  createCase: ({ title, description, priority = "medium" }) =>
  api("/api/cases", { method: "POST", body: { title, description, priority } }),

  // ---- CLIP ----
  analyzeClip: (uploadId, payload = {}) =>
    api(`/api/clip-tags/analyze/${encodeURIComponent(uploadId)}`, { method: "POST", body: payload }),

  getClipResults: (uploadId) =>
    api(`/api/clip-tags/results/${encodeURIComponent(uploadId)}`),

  // ---- CLIP Compare ----
  clipCompare: ({ uploadId1, uploadId2, threshold }) =>
    api(`/api/clip/compare`, {
      method: "POST",
      body: { uploadId1, uploadId2, threshold },
    }),

  clipBatchCompare: ({ uploadIds, threshold }) =>
    api(`/api/clip/batch-compare`, {
      method: "POST",
      body: { uploadIds, threshold },
    }),
};

export default Api;
