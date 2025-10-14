// src/components/ReportTag.jsx
import styles from "./ReportTag.module.css";
import { Api } from "../../api";

export default function ReportTag({ report, onOpen }) {
  if (!report) {
    return (
      <div className={`${styles.report} ${styles.warn}`} title="No report available">
        <span className={styles.dot} />
        <span>No report</span>
        <button className={styles.btn} disabled>Open Report</button>
      </div>
    );
  }

  const status = report.status || "ok"; // adapters default to 'ok'
  const cls =
    status === "warn" ? styles.warn :
    status === "err"  ? styles.err  : styles.ok;

  const name = report.name || report.title || "Report";
  const title = report.createdAt ? `${name} • ${report.createdAt}` : name;

  async function defaultOpen() {
    try {
      const res = await Api.downloadReport(report.id); // fetch() Response
      if (!res.ok) throw new Error("Download failed");
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);

      // Create a temporary link to trigger download
      const a = document.createElement("a");
      a.href = url;
      a.download = `${name.replace(/[^a-zA-Z0-9-_\\.]/g, "_")}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (e) {
      console.error(e);
      alert("Could not open the report.");
    }
  }

  const handleOpen = () => (onOpen ? onOpen(report) : defaultOpen());

  return (
    <div className={`${styles.report} ${cls}`} title={title}>
      <span className={styles.dot} />
      <span>{name} ({report.id})</span>
      <button className={styles.btn} onClick={handleOpen}>Open Report</button>
    </div>
  );
}

