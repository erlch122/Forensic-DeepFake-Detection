import styles from "./ReportTag.module.css";

export default function ReportTag({ report, onOpen }) {
  const cls =
    report.status === "warn" ? styles.warn :
    report.status === "err"  ? styles.err  : styles.ok;

  return (
    <div className={`${styles.report} ${cls}`} title={report.id}>
      <span className={styles.dot} />
      <span>{report.name} ({report.id})</span>
      <button className={styles.btn} onClick={onOpen}>Open Report</button>
    </div>
  );
}
