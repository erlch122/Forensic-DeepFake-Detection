// Field mappers: backend → your UI shape

const mapStatus = (s) => (s === "active" ? "open" : "closed");

const prettyBytes = (bytes) => {
  if (!Number.isFinite(bytes)) return "";
  const u = ["B", "KB", "MB", "GB", "TB"];
  let v = bytes, i = 0;
  while (v >= 1024 && i < u.length - 1) { v /= 1024; i++; }
  return `${Number.isInteger(v) ? v : v.toFixed(1)} ${u[i]}`;
};

const latest = (arr = []) =>
  [...arr].sort((a, b) => (b?.createdAt || "").localeCompare(a?.createdAt || ""))[0];

// Prefer a stored displayName, otherwise build: CASE-123 — 03 — IMG_1234.jpg
function displayTitle(u, caseCode) {
  if (u?.metadata?.displayName) return u.metadata.displayName;

  const code = u?.humanCaseId || caseCode || "";
  const ordinal =
    typeof u?.uploadOrder === "number"
      ? String(u.uploadOrder).padStart(2, "0")
      : undefined;
  const name = u?.originalName || u?.filename || u?.id || "upload";

  const parts = [code, ordinal, name].filter(Boolean);
  return parts.length ? parts.join(" — ") : name;
}

// ---- Cases list item (from GET /api/cases -> { cases:[...] }) ----
// Backend case includes: { id, caseId, title, status, priority, createdAt, caseUploads:[...] }
export function adaptCaseListItem(c) {
  return {
    id: c.caseId,                 // human-readable code shown in UI
    uuid: c.id,                   // UUID for routing
    title: c.title,
    opened: (c.createdAt || "").slice(0, 10),
    status: mapStatus(c.status),  // active|closed|archived → open|closed
    flagged: ["high", "urgent"].includes(c.priority),
    uploads: (c.caseUploads || []).map((u) => ({
      id: u.id,
      title: displayTitle(u, c.caseId),
      at: (u.createdAt || "").replace("T", " ").slice(0, 16),
      size: prettyBytes(u.fileSize),
      notes: u.originalName || u.filename || "",
      fileName: u.originalName || u.filename || "",
      status: u.status || undefined,
      report: null,               // list view stays lightweight
    })),
  };
}

// ---- Case detail (from GET /api/cases/:id -> { case:{...} }) ----
// Backend case includes: caseUploads with uploadReports
export function adaptCaseDetail(c) {
  return {
    id: c.caseId,
    uuid: c.id,
    title: c.title,
    opened: (c.createdAt || "").slice(0, 10),
    status: mapStatus(c.status),
    flagged: ["high", "urgent"].includes(c.priority),
    uploads: (c.caseUploads || []).map((u) => {
      const r = latest(u.uploadReports || []);
      return {
        id: u.id,
        title: displayTitle(u, c.caseId),
        at: (u.createdAt || "").replace("T", " ").slice(0, 16),
        size: prettyBytes(u.fileSize),
        notes: u.originalName || u.filename || "",
        fileName: u.originalName || u.filename || "",
        status: u.status || undefined,
        report: r ? { id: r.id, name: r.title, status: "ok", createdAt: r.createdAt } : null,
      };
    }),
  };
}

// ---- History row (from GET /api/history) ----
export function adaptHistoryItem(u) {
  const r = latest(u.uploadReports || []);
  return {
    id: u.id,
    title: displayTitle(u, u.relatedCase?.caseId),
    at: (u.createdAt || "").replace("T", " ").slice(0, 16),
    size: prettyBytes(u.fileSize),
    notes: u.originalName || u.filename || "",
    status: u.status,
    deepfake: u.isDeepfake ?? null,
    confidence: u.confidenceScore ?? null,
    report: r ? { id: r.id, name: r.title, status: "ok", createdAt: r.createdAt } : null,
    case: {
      uuid: u.relatedCase?.id,
      id: u.relatedCase?.caseId,
      title: u.relatedCase?.title,
      owner: u.relatedCase?.creator?.username,
    },
    uploader: u.uploader?.username || "",
  };
}
