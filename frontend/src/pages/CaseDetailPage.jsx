import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import Breadcrumb from "../components/breadcrumb/BreadCrumb";
import UploadItem from "../components/casedetail/UploadItem";
import { Api } from "../api";
import { adaptCaseDetail } from "../api/adapters";
import { useNavigate } from "react-router-dom";

const panelStyle = {
  border: "1px solid rgba(255,255,255,.08)",
  borderRadius: 14,
  background: "linear-gradient(180deg, rgba(255,255,255,.05), rgba(255,255,255,.015))",
  boxShadow: "0 10px 30px rgba(0,0,0,.35)",
  padding: 16,
};

const chip = {
  padding: "6px 10px",
  borderRadius: 999,
  background: "#162033",
  border: "1px solid rgba(255,255,255,.06)",
  fontSize: ".78rem",
  color: "#b7c0ce",
};

export default function CaseDetailPage() {
  const { id } = useParams(); // UUID or human caseId
  const [c, setCase] = useState(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setErr("");

    Api.getCase(id)
      .then((data) => {
        if (!alive) return;
        if (!data?.case) throw new Error("Case not found");
        // ⬇️ pass the inner case object that matches your backend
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

  if (loading) {
    return (
      <div style={{ maxWidth: 1100, margin: "0 auto", padding: 24 }}>
        Loading case details…
      </div>
    );
  }

  if (err || !c) {
    return (
      <div style={{ maxWidth: 1100, margin: "0 auto", padding: 24 }}>
        {err || "Case not found"}
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 1100, margin: "0 auto", padding: 24 }}>
      <Breadcrumb
        items={[
          { label: "Cases", to: "/cases" },
          { label: `${c.id} · ${c.title}` },
        ]}
      />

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
                color: "#e7eaf0",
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
            <div
              style={{
                textAlign: "center",
                color: "#9aa3b2",
                padding: 28,
              }}
            >
              No uploads yet.
            </div>
          )}
          {c.uploads.map((u) => (
            <UploadItem
              key={u.id}
              upload={u}
              onView={(upload) => navigate(`/uploads/${upload.id}`)}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
