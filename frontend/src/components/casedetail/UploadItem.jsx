import styles from "./UploadItem.module.css";
import ReportTag from "./ReportTag";

export default function UploadItem({ upload }) {
  return (
    <div className={styles.upload}>
      <div className={styles.row}>
        <div>
          <strong>{upload.id}</strong>
          <div className={styles.meta}>
            Uploaded {new Date(upload.at).toLocaleString()} · {upload.size} · {upload.notes}
          </div>
        </div>
        <div>
          <button className={styles.btn}>View Upload</button>
        </div>
      </div>
      <div className={styles.reportWrap}>
        <ReportTag report={upload.report} onOpen={() => alert("Open " + upload.report.id)} />
      </div>
    </div>
  );
}
