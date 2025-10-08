import { useMemo, useState } from "react";
import { CASES } from "../data/cases";
import Header from "../components/header/Header";
import CaseGrid from "../components/cases/CaseGrid";

export default function CasesPage() {
  const [filter, setFilter] = useState("all");
  const [q, setQ] = useState("");

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return CASES.filter(
      (c) =>
        (filter === "all" ||
          c.status === filter ||
          (filter === "flagged" && c.flagged)) &&
        (`${c.id} ${c.title}`.toLowerCase().includes(s))
    );
  }, [filter, q]);

  return (
    <div
      className="cases-page"
      style={{
        minHeight: "100vh",
        overflowY: "auto",
      }}
    >
      {/* Full-width header / navbar */}
      <Header
        title="Cases"
        onSearch={setQ}
        filter={filter}
        setFilter={setFilter}
      />

      {/* Centered content */}
      <div
        style={{
          maxWidth: 1100,
          margin: "0 auto",
          padding: 24,
        }}
      >
        <CaseGrid cases={filtered} />
      </div>
    </div>
  );
}


