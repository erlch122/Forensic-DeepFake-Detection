// src/api/index.js

// --- pick up API base from Vite or CRA env ---
const RAW_BASE =
  (typeof import.meta !== "undefined" &&
    import.meta.env &&
    (import.meta.env.VITE_API_URL ||
      import.meta.env.VITE_API_BASE_URL)) ||
  process.env.REACT_APP_API_URL ||
  process.env.REACT_APP_API_BASE_URL ||
  "";

// strip trailing slashes so we don't end up with //api/...
const BASE_URL = RAW_BASE.replace(/\/+$/, "");

if (typeof window !== "undefined") {
  console.log("[API] BASE_URL =", BASE_URL || "(empty → same-origin)");
}

function authHeader() {
  // merge both branches' storage conventions
  const t =
    localStorage.getItem("accessToken") ||
    localStorage.getItem("token") ||
    sessionStorage.getItem("accessToken") ||
    sessionStorage.getItem("token");
  return t ? { Authorization: `Bearer ${t}` } : {};
}

function qs(obj) {
  const s = new URLSearchParams(
    Object.entries(obj || {}).filter(
      ([, v]) => v !== undefined && v !== null && v !== ""
    )
  ).toString();
  return s ? `?${s}` : "";
}

async function api(
  path,
  { method = "GET", body, headers = {}, isForm = false } = {}
) {
  const h = { ...authHeader(), ...headers };
  if (body && !isForm) h["Content-Type"] = "application/json";

  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: h,
    body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
    credentials: "include",
  });

  if (res.status === 204) return null;

  // --- improved error handling (keep local version’s behavior) ---
  if (!res.ok) {
    const ct = res.headers.get("content-type") || "";
    if (ct.includes("application/json")) {
      let data = null;
      try {
        data = await res.json();
      } catch {}
      const message =
        (data && (data.error || data.message)) ||
        res.statusText ||
        `HTTP ${res.status}`;
      const err = new Error(message);
      if (data && typeof data === "object") {
        err.details = data.details;
        err.data = data;
      }
      err.status = res.status;
      throw err;
    } else {
      let text = "";
      try {
        text = await res.text();
      } catch {}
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
  // ---- Auth / Current user ----
  me: () => api("/api/me"),

  // (these cover endpoints the role-based branch likely added)
  login: (email, password) =>
    api("/api/auth/login", {
      method: "POST",
      body: { email, password },
    }),
  signup: (payload) =>
    api("/api/auth/signup", {
      method: "POST",
      body: payload,
    }),
  updateProfile: (payload) =>
    api("/api/profile", {
      method: "PUT",
      body: payload,
    }),

  // ===== Admin (from local) =====
  adminListUsers: (params = {}) => api(`/api/auth/users${qs(params)}`),
  adminCreateUser: (payload) =>
    api(`/api/auth/admin/create-user`, { method: "POST", body: payload }),
  adminUpdateUser: (userId, payload) =>
    api(`/api/auth/users/${encodeURIComponent(userId)}`, {
      method: "PUT",
      body: payload,
    }),
  adminDeleteUser: (userId) =>
    api(`/api/auth/users/${encodeURIComponent(userId)}`, {
      method: "DELETE",
    }),
  adminResetPassword: (userId, newPassword) =>
    api(`/api/auth/admin/reset-password/${encodeURIComponent(userId)}`, {
      method: "POST",
      body: { newPassword },
    }),
  adminStats: () => api(`/api/auth/admin/stats`),

  // ---- Cases ----
  listCases: async (params = {}) => {
    const data = await api(`/api/cases${qs(params)}`);
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.cases)) return data.cases;
    return [];
  },
  getCase: (caseIdOrUuid) =>
    api(`/api/cases/${encodeURIComponent(caseIdOrUuid)}`),
  // from main branch
  createCase: ({ title, description, priority = "medium" }) =>
    api("/api/cases", {
      method: "POST",
      body: { title, description, priority },
    }),

  // ---- Uploads ----
  // merge the parameter name difference: accept either
  uploadImage: ({ caseIdOrUuid, caseId, file, description }) => {
    const form = new FormData();
    form.append("image", file);
    // prefer the new flexible name, fall back to old
    form.append("caseId", caseIdOrUuid || caseId || "");
    if (description) form.append("description", description);
    return api("/api/upload", {
      method: "POST",
      body: form,
      isForm: true,
    });
  },
  getUpload: (uploadId) =>
    api(`/api/upload/${encodeURIComponent(uploadId)}`),

  // ---- Reports ----
  generateReport: (uploadId, payload = {}) =>
    api(
      `/api/reports/generate/${encodeURIComponent(uploadId)}`,
      { method: "POST", body: payload }
    ),
  downloadReport: (reportId) =>
    fetch(
      `${BASE_URL}/api/reports/${encodeURIComponent(
        reportId
      )}/download`,
      {
        headers: authHeader(),
        credentials: "include",
      }
    ),

  // ---- Reports per case ----
  listReportsForCase: (caseIdOrUuid) =>
    api(`/api/reports/case/${encodeURIComponent(caseIdOrUuid)}`),

  // ---- History / Dashboard ----
  history: (params = {}) => api(`/api/history${qs(params)}`),
  historyStats: () => api("/api/history/stats"),

  // ====== Analysis endpoints (from main branch) ======

  // metadata analysis
  analyzeMetadata: (uploadId) =>
    api(`/api/metadata/analyze/${encodeURIComponent(uploadId)}`, {
      method: "POST",
    }),
  getMetadataResults: (uploadId) =>
    api(`/api/metadata/results/${encodeURIComponent(uploadId)}`),

  // nonescape
  analyzeNonescape: (uploadId) =>
    api(`/api/nonescape/analyze/${encodeURIComponent(uploadId)}`, {
      method: "POST",
    }),
  getNonescapeResults: (uploadId) =>
    api(`/api/nonescape/results/${encodeURIComponent(uploadId)}`),

  // trufor
  analyzeTrufor: (uploadId) =>
    api(`/api/trufor/analyze/${encodeURIComponent(uploadId)}`, {
      method: "POST",
    }),
  getTruforResults: (uploadId) =>
    api(`/api/trufor/results/${encodeURIComponent(uploadId)}`),

  // ---- CLIP ----
  analyzeClip: (uploadId, payload = {}) =>
    api(`/api/clip-tags/analyze/${encodeURIComponent(uploadId)}`, {
      method: "POST",
      body: payload,
    }),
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



