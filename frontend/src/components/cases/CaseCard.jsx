import { Link } from "react-router-dom";
import styles from "./CaseCard.module.css";

export default function CaseCard({ c }) {
  return (
    <article className={styles.card}>
      <div className={styles.header}>
        <span className={styles.badge}>{c.id}</span>
        {c.flagged && <span className={styles.chip}>🚩 Flagged</span>}
      </div>
      <div className={styles.title}>{c.title}</div>
      <div className={styles.chips}>
        <span className={styles.chip}>Opened: {c.opened}</span>
        <span className={styles.chip}>Status: {c.status}</span>
        <span className={styles.chip}>Uploads: {c.uploads.length}</span>
      </div>
      <div className={styles.actions}>
        <Link to={`/cases/${c.id}`} className={`${styles.btn} ${styles.brand}`}>Open</Link>
      </div>
    </article>
  );
}
