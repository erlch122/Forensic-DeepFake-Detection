// src/pages/CasesPage.jsx
import { useEffect, useMemo, useState } from "react";
import Header from "../components/header/Header";
import CaseGrid from "../components/cases/CaseGrid";
import { Api } from "../api";
import { adaptCaseListItem } from "../api/adapters";

export default function CasesPage() {
  const [filter, setFilter] = useState("all");
  const [q, setQ] = useState("");
  const [cases, setCases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        setLoading(true);
        setErr("");

        const rows = await Api.listCases(); // ← now a plain array
        console.log("[/api/cases] rows:", rows.length);

        if (!alive) return;
        setCases(rows.map(adaptCaseListItem));
      } catch (e) {
        if (!alive) return;
        console.error("listCases error:", e);
        setErr(e?.message || "Failed to load cases");
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, []);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return cases.filter(
      (c) =>
        (filter === "all" || c.status === filter || (filter === "flagged" && c.flagged)) &&
        (`${c.id} ${c.title}`.toLowerCase().includes(s))
    );
  }, [cases, filter, q]);

  return (
    <div className="cases-page" style={{ minHeight: "100vh", overflowY: "auto" }}>
      <Header title="Cases" onSearch={setQ} filter={filter} setFilter={setFilter} />
      <div style={{ maxWidth: 1100, margin: "0 auto", padding: 24 }}>
        {loading && <div>Loading cases…</div>}
        {!loading && err && <div style={{ color: "crimson", marginBottom: 12 }}>{err}</div>}
        {!loading && !err && filtered.length === 0 && <div>No cases found.</div>}
        {!loading && !err && filtered.length > 0 && <CaseGrid cases={filtered} />}
      </div>
    </div>
  );
}

