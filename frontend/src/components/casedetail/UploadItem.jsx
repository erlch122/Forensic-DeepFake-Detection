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
      const gen = await Api.generateReport(upload.id, {});
      if (onGenerated) onGenerated(upload);
      const repId = gen?.report?.id || gen?.id || gen?.reportId;
      if (repId) {
        // immediately download after generation
        const res = await Api.downloadReport(repId);
        if (res.ok) {
          const blob = await res.blob();
          const url = window.URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = `analysis_report_${upload.id}.pdf`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          window.URL.revokeObjectURL(url);
          return;
        }
      }
      alert("Report generated; open from the tag below if it did not auto-download.");
    } catch (e) {
      console.error(e);
      alert(e.message || "Failed to generate report");
    }
  };

  const handleDownloadExisting = async () => {
   try {
     const res = await Api.downloadReport(upload?.report?.id);
     if (!res.ok) throw new Error("Download failed");
     const blob = await res.blob();
     const url = window.URL.createObjectURL(blob);
     const a = document.createElement("a");
     a.href = url;
     a.download = `analysis_report_${upload.id}.pdf`;
     document.body.appendChild(a);
     a.click();
     a.remove();
     window.URL.revokeObjectURL(url);
   } catch (e) {
     console.error(e);
     alert(e.message || "Could not download report.");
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
           {upload.report && (
            <button className={styles.btn} onClick={handleDownloadExisting}>
              Download Report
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

