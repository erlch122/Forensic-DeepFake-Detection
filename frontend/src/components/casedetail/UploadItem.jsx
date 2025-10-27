// src/components/UploadItem.jsx
import styles from "./UploadItem.module.css";
import ReportTag from "./ReportTag";
import { Api } from "../../api";

export default function UploadItem({
  upload,
  onView,
  onGenerated,
  // NEW (all optional; non-breaking defaults):
  selectable = false,
  selected = false,
  onToggleSelect,
}) {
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

  const toggleSelect = () => {
    if (selectable && onToggleSelect) onToggleSelect(upload.id);
  };

  return (
    <div className={styles.upload}>
      <div className={styles.row}>
        {/* NEW: optional checkbox for CLIP comparison selection */}
        {selectable && (
          <input
            type="checkbox"
            aria-label={`Select ${upload.notes || upload.id} for comparison`}
            checked={selected}
            onChange={toggleSelect}
            style={{ marginRight: 10, transform: "translateY(1px)" }}
          />
        )}

        <div>
          <strong>
            {upload.title || upload.id}
            {selectable && (
              <span
                style={{
                  marginLeft: 8,
                  fontSize: ".78rem",
                  fontWeight: 600,
                  color: selected ? "#22c55e" : "#9aa3b2",
                }}
              >
                {selected ? "Selected" : "Select to compare"}
              </span>
            )}
          </strong>
          <div className={styles.meta}>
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
              title={
                canGenerate
                  ? "Generate PDF report"
                  : "Report available after analysis completes"
              }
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
        {/* ReportTag safely handles null; omit onOpen to use its default downloader */}
        <ReportTag report={upload.report} />
      </div>
    </div>
  );
}
