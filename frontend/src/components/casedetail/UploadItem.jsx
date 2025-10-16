// src/components/UploadItem.jsx
import styles from "./UploadItem.module.css";
import ReportTag from "./ReportTag";
import { Api } from "../../api";

export default function UploadItem({ upload, onView, onGenerated }) {
  // upload fields expected from adapter:
  // id, at (display string), size (pretty), notes (filename), status? (optional), report? (latest or null)

  const canGenerate = upload.status ? upload.status === "completed" : true;

  const handleView = () => {
    if (onView) return onView(upload);
    // Default: navigate to a detail route if you have one
    window.location.assign(`/uploads/${upload.id}`);
  };

  const handleGenerate = async () => {
    if (!canGenerate) return;

    try {
      await Api.generateReport(upload.id, {
        // Optional extras:
        // title: `Analysis Report - ${upload.id}`,
        // comments: '',
        // includeMetadata: true,
        // includeHeatmap: true,
      });
      // Let parent refresh the case detail if it wants
      if (onGenerated) onGenerated(upload);
      // Or show a quick toast
      alert("Report generation started / completed (check history or refresh).");
    } catch (e) {
      console.error(e);
      alert(e.message || "Failed to generate report");
    }
  };

  return (
    <div className={styles.upload}>
      <div className={styles.row}>
        <div>
          <strong>{upload.id}</strong>
          <div className={styles.meta}>
            {/* Render the preformatted date string directly */}
            Uploaded {upload.at} · {upload.size} · {upload.notes}
            {upload.status && <> · Status: {upload.status}</>}
          </div>
        </div>
        <div className={styles.actions}>
          <button className={styles.btn} onClick={handleView}>
            View Upload
          </button>
          {!upload.report && (
            <button
              className={styles.btn}
              disabled={!canGenerate}
              onClick={handleGenerate}
              title={canGenerate ? "Generate PDF report" : "Report available after analysis completes"}
            >
              Generate Report
            </button>
          )}
        </div>
      </div>

      <div className={styles.reportWrap}>
        {/* ReportTag now safely handles null; you can omit onOpen to use its default downloader */}
        <ReportTag report={upload.report} />
      </div>
    </div>
  );
}

