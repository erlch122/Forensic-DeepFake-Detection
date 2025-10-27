// src/components/cases/CaseGrid.jsx
import CaseCard from "./CaseCard";

export default function CaseGrid({ cases = [] }) {
  // Normalize: ensure we have an array of objects with at least an id/uuid
  const list = Array.isArray(cases)
    ? cases.filter(Boolean)
    : [];

  if (list.length === 0) {
    return (
      <div className="text-gray-500">
        No cases found.
      </div>
    );
  }

  return (
    <div
      className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4"
      role="list"
      aria-label="Cases"
    >
      {list.map((c, i) => {
        const key = c.uuid || c.id || `case-${i}`;
        return (
          <div role="listitem" key={key}>
            <CaseCard c={c} />
          </div>
        );
      })}
    </div>
  );
}



