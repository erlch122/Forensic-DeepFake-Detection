import { Link } from "react-router-dom";
import styles from "./CaseCard.module.css";

export default function CaseCard({ c }) {
  const uploadCount = Array.isArray(c.uploads) ? c.uploads.length : 0;
  const label = c.id || c.uuid || "(no id)";
  const to = `/cases/${encodeURIComponent(c.uuid || c.id || "")}`;

  return (
    <article className={styles.card}>
      <div className={styles.header}>
        <span className={styles.badge}>{label}</span>
        {c.flagged && <span className={styles.chip}>🚩 Flagged</span>}
      </div>

      <div className={styles.title}>{c.title || "(untitled case)"}</div>

      <div className={styles.chips}>
        <span className={styles.chip}>Opened: {c.opened || "-"}</span>
        <span className={styles.chip}>Status: {c.status || "-"}</span>
        <span className={styles.chip}>Uploads: {uploadCount}</span>
      </div>

      <div className={styles.actions}>
        <Link to={to} className={`${styles.btn} ${styles.brand}`} aria-label={`Open case ${label}`}>
          Open
        </Link>
      </div>
    </article>
  );
}


