import React, { useCallback, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import "./UploadComponent.css";
import UploadIcon from "./UploadIcon.png";
import Api from "../../api"; // <-- make sure path is correct

const prettySize = (bytes) => {
  if (!bytes && bytes !== 0) return "";
  const units = ["B", "KB", "MB", "GB"];
  let i = 0;
  let n = bytes;
  while (n >= 1024 && i < units.length - 1) { n /= 1024; i++; }
  return `${n.toFixed(i ? 1 : 0)} ${units[i]}`;
};

const UploadComponent = () => {
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [loading, setLoading] = useState(false);

  // Case selection state
  const [caseModalOpen, setCaseModalOpen] = useState(false);
  const [cases, setCases] = useState([]);
  const [casesLoading, setCasesLoading] = useState(false);
  const [casesErr, setCasesErr] = useState("");
  const [selectedCase, setSelectedCase] = useState(null);

  // Create-case state
  const [creating, setCreating] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");

  const navigate = useNavigate();

  const onSelectFile = useCallback((f) => {
    if (!f) return;
    setFile(f);
    if (f.type.startsWith("image/")) {
      const url = URL.createObjectURL(f);
      setPreviewUrl(url);
    } else {
      setPreviewUrl("");
    }
  }, []);

  const handleInputChange = (e) => {
    const f = e.target.files?.[0];
    onSelectFile(f);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    const f = e.dataTransfer.files?.[0];
    onSelectFile(f);
  };

  const handleDragOver = (e) => e.preventDefault();

  const handleRemove = () => {
    setFile(null);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl("");
    const input = document.getElementById("fileInput");
    if (input) input.value = "";
  };

  const openCaseModal = async () => {
    setCaseModalOpen(true);
    setCasesLoading(true);
    setCasesErr("");
    try {
      const list = await Api.listCases();
      setCases(list || []);
    } catch (e) {
      setCasesErr(e.message || "Failed to load cases");
    } finally {
      setCasesLoading(false);
    }
  };

  const chooseCase = (c) => {
    setSelectedCase(c);
    setCaseModalOpen(false);
  };

  const handleCreateCase = async (e) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setCreating(true);
    try {
      const { case: created } = await Api.createCase({
        title: newTitle.trim(),
        description: newDesc.trim(),
      });
      // add to list & select it
      setCases((prev) => [created, ...prev]);
      setSelectedCase(created);
      setNewTitle("");
      setNewDesc("");
      setCaseModalOpen(false);
    } catch (err) {
      alert(err.message || "Failed to create case");
    } finally {
      setCreating(false);
    }
  };

  const handleStartAnalysis = async () => {
    if (!file || !selectedCase) return;
    setLoading(true);
    try {
      // Always use the DB UUID for the upload route
      const caseDbId = selectedCase.id;

      // 1) Upload
      const up = await Api.uploadImage({ caseId: caseDbId, file, description: "" });
      const uploadId = up?.upload?.id;
      if (!uploadId) throw new Error("Upload failed: no upload id");

      // 2) Kick off all analyses in parallel
      await Promise.allSettled([
        Api.analyzeMetadata(uploadId),
        Api.analyzeNonescape(uploadId),
        Api.analyzeTrufor(uploadId),
        Api.analyzeClip(uploadId, { topK: 8, threshold: 0.15 })
      ]);

      // 3) Fetch results
      const [metaRes, nonescapeRes, truforRes,clipRes] = await Promise.allSettled([
        Api.getMetadataResults(uploadId),
        Api.getNonescapeResults(uploadId),
        Api.getTruforResults(uploadId),
        Api.getClipResults(uploadId)
      ]);

      const results = {
        metadata: metaRes.status === "fulfilled" ? metaRes.value?.metadata : null,
        nonescape: nonescapeRes.status === "fulfilled" ? nonescapeRes.value?.nonescape : null,
        trufor: truforRes.status === "fulfilled" ? truforRes.value?.trufor : null,
        clip:      clipRes.status    === "fulfilled" ? (clipRes.value?.tagging || clipRes.value) : null,
        uploadId,
      };

      // 4) Navigate to results
      navigate("/results", {
        state: {
          fileName: file.name,
          fileSize: file.size,
          fileType: file.type,
          previewUrl,
          tempId: uploadId,
          results,
          caseRef: { id: selectedCase.id, caseId: selectedCase.caseId, title: selectedCase.title },
        },
      });
    } catch (e) {
      console.error(e);
      alert(e.message || "Analysis failed");
    } finally {
      setLoading(false);
    }
  };

  const isImage = useMemo(() => !!file && file.type.startsWith("image/"), [file]);

  return (
    <div className="upload-page">
      <div className="page-container">
        <h2 className="page__title">Upload Media for Analysis</h2>
        <p className="page__subtitle">
          Upload images to detect deepfakes, manipulations and authenticity issues
        </p>

        <div className="panel">
          <h3 className="panel__title">
            <img src={UploadIcon} alt="Upload icon" />
            File Upload
          </h3>

          {!file ? (
            <div className="upload-box" onDrop={handleDrop} onDragOver={handleDragOver}>
              <div className="upload-icon" aria-hidden>
                <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12 3l-6 6h4v6h4V9h4l-6-6zM6 19v2h12v-2H6z" />
                </svg>
              </div>
              <p className="upload-instructions">Drop your file here or click to browse</p>
              <small className="upload-support">Supports: JPG, PNG</small>

              <input
                type="file"
                id="fileInput"
                className="file-input"
                accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                onChange={handleInputChange}
              />
              <label htmlFor="fileInput" className="select-btn">Select File</label>
              <small className="upload-max">Maximum file size: 100MB</small>
            </div>
          ) : (
            <div className="selected-file-card">
              <div className="file-left">
                {isImage ? <img className="file-thumb" src={previewUrl} alt={file.name} /> : <div className="file-thumb file-thumb--placeholder" />}
                <div className="file-meta">
                  <div className="file-name" title={file.name}>{file.name}</div>
                  <div className="file-sub">{file.type || "Unknown type"} · {prettySize(file.size)}</div>
                </div>
              </div>

              {/* Selected case chip */}
              {selectedCase ? (
                <div className="case-chip">
                  <span className="case-pill">
                    {selectedCase.caseId || selectedCase.id} — {selectedCase.title}
                  </span>
                  <button className="ghost-btn" onClick={() => setSelectedCase(null)}>Change</button>
                </div>
              ) : (
                <div className="file-actions">
                  <button type="button" className="text-link" onClick={openCaseModal}>Select case</button>
                  <label htmlFor="fileInput" className="text-link">Upload different file</label>
                  <button type="button" className="ghost-btn" onClick={handleRemove}>Remove</button>
                </div>
              )}

              <input
                type="file"
                id="fileInput"
                className="file-input"
                accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                onChange={handleInputChange}
              />

              <div className="file-cta" style={{ gap: 8 }}>
                <button type="button" className="ghost-btn" onClick={openCaseModal}>
                  {selectedCase ? "Select another case" : "Select case"}
                </button>
                <button
                  type="button"
                  className="primary-btn"
                  onClick={handleStartAnalysis}
                  disabled={!file || !selectedCase || loading}
                  title={!selectedCase ? "Select a case first" : undefined}
                >
                  {loading ? "Analyzing…" : "Start analysis"}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Optional panels */}
        <div className="panel">
          <h3 className="panel__title">Analysis Types</h3>
          <div className="analysis-types">
            <div className="analysis-card"><h4>ELA Analysis</h4><p>Error Level Analysis…</p></div>
            <div className="analysis-card"><h4>GAN Detection</h4><p>AI-powered detection…</p></div>
            <div className="analysis-card"><h4>Metadata Analysis</h4><p>EXIF data extraction…</p></div>
          </div>
        </div>

        <div className="panel">
          <h3 className="panel__title">Security & Privacy</h3>
          <ul className="security-list">
            <li>All files are processed securely and deleted after analysis</li>
            <li>Results are encrypted and stored per policy</li>
            <li>Chain of custody documentation generated</li>
            <li>Compliant with forensic standards</li>
          </ul>
        </div>
      </div>

      {/* ==== Case modal ==== */}
      {caseModalOpen && (
        <div className="modal-backdrop" onClick={() => setCaseModalOpen(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h4>Select a case</h4>
              <button className="ghost-btn" onClick={() => setCaseModalOpen(false)}>Close</button>
            </div>

            <div className="modal-body">
              {casesLoading ? (
                <div className="muted">Loading cases…</div>
              ) : casesErr ? (
                <div className="error-msg">{casesErr}</div>
              ) : cases.length === 0 ? (
                <div className="muted">No cases yet.</div>
              ) : (
                <ul className="case-list">
                  {cases.map((c) => (
                    <li key={c.id} className="case-row">
                      <div className="case-main">
                        <div className="case-id">{c.caseId || c.id}</div>
                        <div className="case-title">{c.title}</div>
                        {c.priority && <span className={`badge prio-${c.priority}`}>{c.priority}</span>}
                      </div>
                      <button className="primary-btn" onClick={() => chooseCase(c)}>Select</button>
                    </li>
                  ))}
                </ul>
              )}

              <hr className="divider" />

              <form onSubmit={handleCreateCase} className="create-form">
                <h5>Create new case</h5>
                <input
                  type="text"
                  placeholder="Case title *"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  required
                />
                <textarea
                  placeholder="Description (optional)"
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  rows={3}
                />
                <div className="form-actions">
                  <button type="submit" className="ghost-btn" disabled={creating || !newTitle.trim()}>
                    {creating ? "Creating…" : "Create case"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default UploadComponent;
