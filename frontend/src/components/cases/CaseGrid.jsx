import CaseCard from "./CaseCard";
import styles from "./CaseGrid.module.css";

export default function CaseGrid({ cases }) {
  if (!cases.length) return <div className={styles.empty}>No cases found.</div>;
  return (
    <div className={styles.grid}>
      {cases.map((c) => <CaseCard key={c.id} c={c} />)}
    </div>
  );
}
