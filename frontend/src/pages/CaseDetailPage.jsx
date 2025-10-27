import { useEffect, useMemo, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import Breadcrumb from "../components/breadcrumb/BreadCrumb";
import UploadItem from "../components/casedetail/UploadItem";
import { Api } from "../api";
import { adaptCaseDetail } from "../api/adapters";

const panelStyle = {
  border: "1px solid rgba(255,255,255,.08)",
  borderRadius: 14,
  background: "linear-gradient(180deg, rgba(255,255,255,.05), rgba(255,255,255,.015))",
  boxShadow: "0 10px 30px rgba(0,0,0,.35)",
  padding: 16,
};

// dark text colors already used elsewhere in this app
const TEXT_DARK = "#0f172a";   // deep slate
const TEXT_MUTED = "#374151";  // slate-700


const chip = {
  padding: "6px 10px",
  borderRadius: 999,
  background: "#162033",
  border: "1px solid rgba(255,255,255,.06)",
  fontSize: ".78rem",
  color: "#b7c0ce",
  background: "rgba(15,23,42,.06)",       // faint deep-slate
  border: "1px solid rgba(15,23,42,.15)", // deep-slate border
  fontSize: ".78rem",
  color: TEXT_DARK
};

export default function CaseDetailPage() {
  const { id } = useParams(); // UUID or human caseId
  const [c, setCase] = useState(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const navigate = useNavigate();

  // NEW: selection + threshold + results
  const [selected, setSelected] = useState([]); // array of uploadIds
  const [threshold, setThreshold] = useState(0.60); // default matches backend
  const [comparing, setComparing] = useState(false);
  const [compareResult, setCompareResult] = useState(null); // { mode: 'pair'|'batch', data: ... }
  const [showResults, setShowResults] = useState(false);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setErr("");

    Api.getCase(id)
      .then((data) => {
        if (!alive) return;
        if (!data?.case) throw new Error("Case not found");
        setCase(adaptCaseDetail(data.case));
      })
      .catch((e) => {
        if (!alive) return;
        setErr(e?.message || "Failed to load case");
      })
      .finally(() => alive && setLoading(false));

    return () => {
      alive = false;
    };
  }, [id]);

  const canCompare = selected.length >= 2;

  const handleToggleSelect = (uploadId) => {
    setSelected((prev) =>
      prev.includes(uploadId) ? prev.filter((x) => x !== uploadId) : [...prev, uploadId]
    );
  };

  const resetResults = () => {
    setCompareResult(null);
    setShowResults(false);
  };

  const runCompare = async () => {
    if (!canCompare) return;
    setComparing(true);
    setCompareResult(null);

    try {
      if (selected.length === 2) {
        // Pairwise endpoint
        const [uploadId1, uploadId2] = selected;
        const res = await Api.clipCompare({ uploadId1, uploadId2, threshold: Number(threshold) || 0.60 });
        setCompareResult({ mode: "pair", data: res });
      } else {
        // Batch endpoint
        const res = await Api.clipBatchCompare({ uploadIds: selected, threshold: Number(threshold) || 0.60 });
        setCompareResult({ mode: "batch", data: res });
      }
      setShowResults(true);
    } catch (e) {
      alert(e.message || "CLIP comparison failed");
    } finally {
      setComparing(false);
    }
  };

  // convenience map for names in the table
  const nameById = useMemo(() => {
    const m = {};
    c?.uploads?.forEach((u) => (m[u.id] = u.fileName || u.filename || u.originalName || u.id));
    return m;
  }, [c?.uploads]);

  if (loading) {
    return (
      <div style={{ maxWidth: 1100, margin: "0 auto", padding: 24, color: TEXT_DARK }}>
        Loading case details…
      </div>
    );
  }

  if (err || !c) {
    return (
      <div style={{ maxWidth: 1100, margin: "0 auto", padding: 24, color: TEXT_DARK }}>
        {err || "Case not found"}
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 1100, margin: "0 auto", padding: 24, color: TEXT_DARK }}>
        <div style={{ color: "#0f172a", fontWeight: 600 }}>
          <Breadcrumb
            items={[
              { label: "Cases", to: "/cases" },
              { label: `${c.id} · ${c.title}` },
            ]}
          />
        </div>

      <div style={panelStyle}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
            flexWrap: "wrap",
          }}
        >
          <div>
            <span
              style={{
                padding: "6px 10px",
                borderRadius: 999,
                background: "rgba(37,99,235,.15)",
                border: "1px solid rgba(37,99,235,.35)",
                fontSize: ".75rem",
                fontWeight: 700,
                color: TEXT_DARK,
              }}
            >
              {c.id}
            </span>
            <div style={{ fontWeight: 800, margin: "10px 0 6px" }}>
              {c.title}
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <span style={chip}>Opened: {c.opened}</span>
              <span style={chip}>Status: {c.status}</span>
              <span style={chip}>Uploads: {c.uploads.length}</span>
            </div>
          </div>

          {/* TOP RIGHT: threshold + compare button */}
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <label style={{ color: "#1e293b", fontSize: ".85rem", fontWeight: 600 }}>
              Threshold&nbsp;
              <input
                type="number"
                step="0.01"
                min="0"
                max="1"
                value={threshold}
                onChange={(e) => setThreshold(e.target.value)}
                style={{
                  width: 84,
                  padding: "6px 8px",
                  borderRadius: 8,
                  border: "1px solid rgba(255,255,255,.12)",
                  background: "rgba(255,255,255,.06)",
                  color: "#000000ff",
                }}
                title="Minimum similarity to consider 'same_room'"
              />
            </label>

            <button
              onClick={runCompare}
              disabled={!canCompare || comparing}
              title={!canCompare ? "Select at least two images" : "Compare with CLIP"}
              style={{
                padding: "10px 14px",
                borderRadius: 10,
                background: canCompare ? "#1f2937" : "#111827",
                color: "#fff",
                border: "1px solid #374151",
                fontWeight: 700,
                cursor: canCompare ? "pointer" : "not-allowed",
                opacity: comparing ? 0.7 : 1,
              }}
            >
              {comparing ? "Comparing…" : `Compare (CLIP)`}
            </button>
          </div>
        </div>

        <div
          style={{
            height: 1,
            background:
              "linear-gradient(90deg, transparent, rgba(255,255,255,.12), transparent)",
            margin: "14px 0",
          }}
        />

        <strong>Previous Analysis Uploads</strong>
        <div style={{ marginTop: 8 }}>
          {c.uploads.length === 0 && (
            <div style={{ textAlign: "center", color: TEXT_MUTED, padding: 28 }}>
              No uploads yet.
            </div>
          )}

          {/* SELECTABLE LIST */}
          {c.uploads.map((u) => (
            <UploadItem
              key={u.id}
              upload={u}
              onView={(upload) => navigate(`/uploads/${upload.id}`)}
              selectable
              selected={selected.includes(u.id)}
              onToggleSelect={handleToggleSelect}
            />
          ))}
        </div>
      </div>

      {/* RESULTS MODAL */}
      {showResults && compareResult && (
        <div
          onClick={() => setShowResults(false)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,.5)",
            display: "grid",
            placeItems: "center",
            zIndex: 9999,
            padding: 16,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "min(900px, 95vw)",
              background: "#0f172a",
              color: "#e7eaf0",
              border: "1px solid rgba(255,255,255,.08)",
              borderRadius: 12,
              boxShadow: "0 10px 30px rgba(0,0,0,.5)",
              padding: 16,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3 style={{ margin: 0 }}>CLIP Comparison Results</h3>
              <button
                onClick={() => { setShowResults(false); resetResults(); }}
                style={{
                  background: "transparent",
                  border: "1px solid rgba(255,255,255,.2)",
                  borderRadius: 8,
                  color: "#cfd6e3",
                  padding: "6px 10px",
                  cursor: "pointer",
                }}
              >
                Close
              </button>
            </div>

            <div style={{ marginTop: 10, fontSize: ".9rem", color: "#cfd6e3" }}>
              Threshold: <strong>{Number(threshold).toFixed(2)}</strong>
            </div>

            {/* Pairwise view */}
            {compareResult.mode === "pair" && (
              <div style={{ marginTop: 12 }}>
                <div style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr 140px 140px",
                  gap: 10,
                  alignItems: "center",
                  borderBottom: "1px solid rgba(255,255,255,.08)",
                  paddingBottom: 8,
                  marginBottom: 8,
                  fontWeight: 700
                }}>
                  <div>Image A</div>
                  <div>Image B</div>
                  <div style={{ textAlign: "right" }}>Similarity</div>
                  <div style={{ textAlign: "right" }}>Same Room?</div>
                </div>

                <div style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr 140px 140px",
                  gap: 10,
                  alignItems: "center",
                  padding: "6px 0",
                  background: "rgba(255,255,255,.02)",
                  borderRadius: 8
                }}>
                  <div title={compareResult.data?.upload1?.fileName}>
                    {nameById[compareResult.data?.upload1?.id] || compareResult.data?.upload1?.fileName}
                  </div>
                  <div title={compareResult.data?.upload2?.fileName}>
                    {nameById[compareResult.data?.upload2?.id] || compareResult.data?.upload2?.fileName}
                  </div>
                  <div style={{ textAlign: "right", fontWeight: 700 }}>
                    {(compareResult.data?.similarity ?? 0).toFixed(3)}
                  </div>
                  <div style={{ textAlign: "right" }}>
                    {compareResult.data?.same_room ? (
                      <span style={{ color: "#22c55e", fontWeight: 700 }}>Yes</span>
                    ) : (
                      <span style={{ color: "#ef4444", fontWeight: 700 }}>No</span>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Batch view */}
            {compareResult.mode === "batch" && (
              <div style={{ marginTop: 12 }}>
                <div style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr 120px 120px",
                  gap: 10,
                  alignItems: "center",
                  borderBottom: "1px solid rgba(255,255,255,.08)",
                  paddingBottom: 8,
                  marginBottom: 8,
                  fontWeight: 700
                }}>
                  <div>Image A</div>
                  <div>Image B</div>
                  <div style={{ textAlign: "right" }}>Similarity</div>
                  <div style={{ textAlign: "right" }}>Same Room?</div>
                </div>

                {([...compareResult.data?.comparisons] || [])
                  .sort((a, b) => (b.similarity ?? 0) - (a.similarity ?? 0))
                  .map((row, i) => (
                  <div key={i} style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr 120px 120px",
                    gap: 10,
                    alignItems: "center",
                    padding: "6px 0",
                    borderBottom: "1px dashed rgba(255,255,255,.06)"
                  }}>
                    <div title={row.upload1?.fileName}>
                      {nameById[row.upload1?.id] || row.upload1?.fileName || row.upload1?.id}
                    </div>
                    <div title={row.upload2?.fileName}>
                      {nameById[row.upload2?.id] || row.upload2?.fileName || row.upload2?.id}
                    </div>
                    <div style={{ textAlign: "right", fontWeight: 700 }}>
                      {(row.similarity ?? 0).toFixed(3)}
                    </div>
                    <div style={{ textAlign: "right" }}>
                      {row.same_room ? (
                        <span style={{ color: "#22c55e", fontWeight: 700 }}>Yes</span>
                      ) : (
                        <span style={{ color: "#ef4444", fontWeight: 700 }}>No</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
