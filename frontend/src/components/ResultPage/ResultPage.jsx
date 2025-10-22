import React, { useEffect, useMemo, useState } from "react";
import "./ResultPage.css";
import Header from "../header/Header";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { Api } from "../../api";

const pct = (v) => {
  if (v == null) return 0;
  const n = typeof v === "number" ? v : parseFloat(v);
  if (Number.isNaN(n)) return 0;
  return Math.max(0, Math.min(100, n <= 1 ? Math.round(n * 100) : Math.round(n)));
};

const prettyBytes = (n) => {
  const b = Number(n || 0);
  if (!b) return "0 B";
  const u = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(b) / Math.log(1024));
  return `${(b / Math.pow(1024, i)).toFixed(2)} ${u[i]}`;
};

const prettyDate = (s) => (s ? String(s).replace("T", " ").replace("Z", "") : "—");

// Turn an Upload.filePath (absolute or relative) into a browser URL under /uploads
function toPublicUrl(filePath) {
  if (!filePath) return "";
  const API_BASE = process.env.REACT_APP_API_URL || "";
  const norm = String(filePath).replace(/\\/g, "/");
  if (norm.startsWith("uploads/")) return `${API_BASE}/${norm}`;
  const idx = norm.toLowerCase().lastIndexOf("/uploads/");
  if (idx >= 0) {
    const rel = norm.slice(idx + 1);
    return `${API_BASE}/${rel}`;
  }
  return `${API_BASE}/${norm}`;
}

export default function ResultPage() {
  const { state } = useLocation();
  const { id: paramUploadId } = useParams();
  const navigate = useNavigate();

  // shared state (both flows)
  const [fileName, setFileName] = useState(state?.fileName ?? "");
  const [fileType, setFileType] = useState(state?.fileType ?? "");
  const [fileSize, setFileSize] = useState(state?.fileSize ?? 0);
  const [previewUrl, setPreviewUrl] = useState(state?.previewUrl ?? "");
  const [uploadId, setUploadId] = useState(state?.tempId ?? paramUploadId ?? "");
  const [caseRef, setCaseRef] = useState(state?.caseRef ?? null);
  const [results, setResults] = useState(state?.results ?? null);
  const [loading, setLoading] = useState(!state?.results && !!paramUploadId);
  const [err, setErr] = useState("");
  const [activeTab, setActiveTab] = useState("metadata");

  // fetch by :id when router state is missing
  useEffect(() => {
    let alive = true;
    if (!paramUploadId || state?.results) return;
    (async () => {
      try {
        setLoading(true);
        setErr("");

        // 1) upload record
        const upRes = await Api.getUpload(paramUploadId);
        const up = upRes?.upload;
        if (!up) throw new Error("Upload not found");

        const name = up.originalName || up.filename || "file";
        const type = up.mimeType || "image";
        const size = up.fileSize || 0;
        const imgUrl = toPublicUrl(up.filePath);

        if (!alive) return;
        setFileName(name);
        setFileType(type);
        setFileSize(size);
        setPreviewUrl(imgUrl);
        setUploadId(up.id);

        // 2) results
        const [metaRes, nonescapeRes, truforRes,clipRes] = await Promise.allSettled([
          Api.getMetadataResults(up.id),
          Api.getNonescapeResults(up.id),
          Api.getTruforResults(up.id),
          Api.getClipResults(up.id)
        ]);

        const r = {
          metadata: metaRes.status === "fulfilled" ? metaRes.value?.metadata : null,
          nonescape: nonescapeRes.status === "fulfilled" ? nonescapeRes.value?.nonescape : null,
          trufor: truforRes.status === "fulfilled" ? truforRes.value?.trufor : null,
          clip: clipRes.status === "fulfilled" ? (clipRes.value?.tagging || clipRes.value) : null,
        };

        if (!alive) return;
        setResults(r);
      } catch (e) {
        if (!alive) return;
        console.error(e);
        setErr(e?.message || "Failed to load results");
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [paramUploadId, state?.results]);

  // if neither state nor :id, bounce to upload
  useEffect(() => {
    if (!state?.results && !paramUploadId) navigate("/upload", { replace: true });
  }, [state?.results, paramUploadId, navigate]);

  const truforScorePct = useMemo(
    () => pct(results?.trufor?.score ?? results?.trufor?.confidence),
    [results]
  );
  const metaSuspPct = useMemo(
  () => pct(results?.metadata?.suspicion_score),
  [results]
);
  const nonescapePct = useMemo(() => pct(results?.nonescape?.confidence), [results]);
  const highRisk =
    truforScorePct >= 70 || nonescapePct >= 90 || (results?.metadata?.risk_score || 0) >= 0.7;

  const API_BASE = process.env.REACT_APP_API_URL || "";
  const heatmapUrl = results?.trufor?.heatmap_path
    ? `${API_BASE}/${String(results.trufor.heatmap_path).replace(/\\/g, "/")}`
    : null;
  const confmapUrl = results?.trufor?.confidence_path
    ? `${API_BASE}/${String(results.trufor.confidence_path).replace(/\\/g, "/")}`
    : null;

  
  const ex = useMemo(() => {
    const s = results?.metadata?.exif_summary;
    if (s) return s;

    const d = results?.metadata?.exif_data;
    if (!d) return {};

    
    return {
      make: d.Make,
      model: d.Model,
      software: d.Software,
      creator_tool: d.CreatorTool,
      datetime_original: d.DateTimeOriginal,
      create_date: d.CreateDate,
      modify_date: d.ModifyDate,
      gps_latitude: d.GPSLatitude,
      gps_longitude: d.GPSLongitude,
      color_space: d.ColorSpace,
      image_width: d.ImageWidth,
      image_height: d.ImageHeight,
    };
  }, [results]);

  const fileInfo = results?.metadata?.file_info || {};
  const issues = results?.metadata?.issues || [];

  async function downloadJson() {
    const payload = {
      uploadId,
      fileName,
      fileType,
      fileSize,
      caseRef,
      results,
      exported_at: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(fileName || uploadId || "analysis").replace(/[^a-z0-9._-]/gi, "_")}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  async function downloadPdf() {
    try {
      const gen = await Api.generateReport(uploadId, {});
      const repId = gen?.report?.id || gen?.id || gen?.reportId; // accept all shapes
      if (!repId) throw new Error("Report id not returned");
      const res = await Api.downloadReport(repId);
      if (!res.ok) throw new Error("Download failed");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${(fileName || "analysis_report").replace(/[^a-z0-9._-]/gi, "_")}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      console.error(e);
      alert(e.message || "Could not download PDF report.");
    }
  }

  if (loading) return <div style={{ padding: 24 }}>Loading results…</div>;
  if (err) return <div style={{ padding: 24, color: "crimson" }}>{err}</div>;
  if (!previewUrl) return null;

  return (
    <>
      <Header />

      <div className="page results-page">
        {/* top action bar */}
        <div className="action-bar">
          <button className="btn-lite" onClick={downloadJson}>Download JSON</button>
          <button className="btn-dark" onClick={downloadPdf}>Download PDF Report</button>
        </div>

        {/* two-panel header */}
        <div className="results-main">
          <div className="media-preview">
            <h3>Media Preview</h3>
            <img src={previewUrl} alt={fileName || "Preview"} className="media-img" />
            <p className="file-name">{fileName}</p>
            <div className="subtle">
              {(fileType || "image")} · {prettyBytes(fileSize)}
            </div>
            {uploadId && <div className="analysis-id">Upload ID: {uploadId}</div>}
            {caseRef && (
              <div className="case-pill" style={{ marginTop: 8 }}>
                {caseRef.caseId || caseRef.id} — {caseRef.title}
              </div>
            )}
          </div>

          <div className="analysis-summary">
            <h3>Analysis Summary</h3>

            <div className="summary-item">
              <p className="k">Deepfake Confidence score (Nonescape)</p>
              <div className="bar">
                <div className="fill" style={{ width: `${nonescapePct}%` }} />
              </div>
              <span className="v">{nonescapePct}%</span>
            </div>

            <div className="summary-item">
              <p className="k">Tampered Confidence score (Trufor)</p>
              <div className="bar">
                <div className="fill" style={{ width: `${truforScorePct}%` }} />
              </div>
              <span className="v">{truforScorePct}%</span>
            </div>

            <div className="summary-item">
              <p className="k">Metadata Suspicion Score</p>
              <div className="bar">
                <div className="fill" style={{ width: `${metaSuspPct}%` }} />
              </div>
              <span className="v">{metaSuspPct}%</span>
            </div>

            {/* <div className="summary-item">
              <p className="k">Metadata Risk</p>
              <span className={results?.metadata?.has_suspicious_metadata ? "label warning" : "label safe"}>
                {results?.metadata?.has_suspicious_metadata ? "Suspicious" : "OK"}
              </span>
            </div>

            <div className="cell">
              <div className="k">Suspicion Score</div>
              <div className="v">{Math.round(results?.metadata?.suspicion_score ?? 0)} / 100</div>
            </div> */}

            {/* risk tag */}
            {highRisk ? (
              <div className="risk-tag high">High Risk</div>
            ) : (
              <div className="risk-tag authentic">Authentic</div>
            )}
          </div>
        </div>

        {/* four tabs */}
        <div className="tabs">
          <button className={activeTab === "metadata" ? "active" : ""} onClick={() => setActiveTab("metadata")}>Metadata</button>
          <button className={activeTab === "nonescape" ? "active" : ""} onClick={() => setActiveTab("nonescape")}>Nonescape</button>
          <button className={activeTab === "trufor" ? "active" : ""} onClick={() => setActiveTab("trufor")}>TruFor</button>
          <button className={activeTab === "clip" ? "active" : ""} onClick={() => setActiveTab("clip")}>CLIP</button>
        </div>

        {/* tab bodies */}
        <div className="tab-container">
          {activeTab === "metadata" && (
            <div className="tab-content">
              <h4>File Metadata</h4>

              {/* Full-width 4-column grid */}
              <div className="grid4 fullwidth">
                <div className="cell">
                  <div className="k">Device</div>
                  <div className="v">{[ex.make, ex.model].filter(Boolean).join(" ") || "—"}</div>
                </div>
                <div className="cell">
                  <div className="k">Modified</div>
                  <div className="v">{prettyDate(ex.modify_date)}</div>
                </div>
                <div className="cell">
                  <div className="k">Software</div>
                  <div className="v">{ex.software || "—"}</div>
                </div>
                <div className="cell">
                  <div className="k">Creator Tool</div>
                  <div className="v">{ex.creator_tool || "—"}</div>
                </div>
                <div className="cell">
                  <div className="k">Created</div>
                  <div className="v">{prettyDate(ex.datetime_original || ex.create_date)}</div>
                </div>
                <div className="cell">
                  <div className="k">Camera Info</div>
                  <div className="v">
                    {ex.image_width && ex.image_height
                      ? `${ex.image_width} × ${ex.image_height}`
                      : results?.trufor?.image_size?.join(" × ") || "—"}
                    {ex.color_space ? ` · ${ex.color_space}` : ""}
                  </div>
                </div>

                <div className="cell">
                  <div className="k">GPS</div>
                  <div className="v">
                    {(ex.gps_latitude != null && ex.gps_longitude != null)
                      ? `${ex.gps_latitude}, ${ex.gps_longitude}`
                      : "—"}
                  </div>
                </div>
                <div className="cell">
                  <div className="k">Hash (SHA-256)</div>
                  <div className="v mono">{fileInfo.sha256 || "—"}</div>
                </div>
                <div className="cell">
                  <div className="k">Type</div>
                  <div className="v">
                    {fileInfo.actual_type || fileType || "—"}
                    {fileInfo.extension ? ` · ${fileInfo.extension}` : ""}
                  </div>
                </div>
                <div className="cell">
                  <div className="k">Size</div>
                  <div className="v">{prettyBytes(fileInfo.size_bytes || fileSize)}</div>
                </div>
              </div>

              {!!issues.length && (
                <>
                  <h5 className="mt-16">Issues</h5>
                  <ul className="issues">
                    {issues.map((it, i) => {
                      const reason = it.detail || it.why; // <- include `why`
                      const extra = it.fields || it.field_values;
                      return (
                        <li key={i}>
                          <strong>{it.type}</strong>
                          {reason ? ` — ${reason}` : ""}
                          {extra ? <> <code className="mono">{JSON.stringify(extra)}</code></> : null}
                        </li>
                      );
                    })}
                  </ul>
                </>
              )}
            </div>
          )}

          {activeTab === "trufor" && (
            <div className="tab-content">
              <h4>TruFor</h4>
              <p className="subtle"><strong>Score:</strong> {truforScorePct}%</p>

              <div className="heatmaps">
                {heatmapUrl ? (
                  <div className="heatmap-card">
                    <div className="k">Manipulation Heatmap</div>
                    <img src={heatmapUrl} alt="Manipulation Heatmap" className="heatmap-img small" />
                  </div>
                ) : (
                  <div className="heatmap-card">
                    <div className="k">Manipulation Heatmap</div>
                    <div className="muted">Not available.</div>
                  </div>
                )}

                {confmapUrl ? (
                  <div className="heatmap-card">
                    <div className="k">Confidence Map</div>
                    <img src={confmapUrl} alt="Confidence Map" className="heatmap-img small" />
                  </div>
                ) : (
                  <div className="heatmap-card">
                    <div className="k">Confidence Map</div>
                    <div className="muted">Not available.</div>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === "nonescape" && (
            <div className="tab-content">
              <h4>Nonescape</h4>
              <div className="confidence-meter">
                <div className="meter-bar">
                  <div className="fill" style={{ width: `${nonescapePct}%` }} />
                </div>
                <p className="subtle"><strong>Confidence:</strong> {nonescapePct}%</p>
                <p className="subtle">
                  <strong>Is Synthetic:</strong> {results?.nonescape?.is_synthetic ? "Yes" : "No"}
                </p>
              </div>
            </div>
          )}

          {activeTab === "clip" && (
            <div className="tab-content">
              <h4>CLIP</h4>
              {!results?.clip ? (
                <p className="muted">No CLIP results yet.</p>
              ) : (
                <>
                  {/* Summary
                  <div className="subtle" style={{ marginBottom: 10 }}>
                    <strong>Threshold:</strong> {results.clip.threshold ?? 0.15}
                    {results.clip.analyzed_at ? (
                      <> · <strong>Analyzed:</strong> {String(results.clip.analyzed_at).replace("T"," ").replace("Z","")}</>
                    ) : null}
                  </div> */}

                  {/* Top tags with mini bars */}
                  <h5 style={{ margin: "8px 0 6px" }}>Tags</h5>
                  <div className="clip-tags">
                    {(results.clip.tags || []).map((t, i) => (
                      <div key={`${t.label}-${i}`} className="clip-row">
                        <div className="clip-label">{t.label}</div>
                        <div className="clip-bar">
                          <div className="clip-fill" style={{ width: `${Math.round((t.confidence || 0) * 100)}%` }} />
                        </div>
                        <div className="clip-score">{Math.round((t.confidence || 0) * 100)}%</div>
                      </div>
                    ))}
                    {(!results.clip.tags || results.clip.tags.length === 0) && (
                      <div className="muted">No tags found.</div>
                    )}
                  </div>

                  {/* Suggested labels
                  <h5 style={{ margin: "12px 0 6px" }}>Suggested Labels</h5>
                  <div className="clip-chips">
                    {(results.clip.suggested_tags || []).map((s, i) => (
                      <span key={`${s.label}-${i}`} className="chip">
                        {s.label}{typeof s.confidence === "number" ? ` · ${Math.round(s.confidence * 100)}%` : ""}
                      </span>
                    ))}
                    {(!results.clip.suggested_tags || results.clip.suggested_tags.length === 0) && (
                      <div className="muted">No suggestions.</div>
                    )}
                  </div> */}
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
