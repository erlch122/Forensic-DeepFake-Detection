import React from "react";
import "./UploadComponent.css";
import UploadIcon from "./UploadIcon.png"; // Small icon for panel title

/**
 * UploadComponent
 * ----------------
 * Renders the upload page with:
 * - Page title and subtitle
 * - File upload panel (with drag & drop + browse option)
 * - Analysis types panel (available analysis methods)
 * - Security & privacy panel (compliance and guarantees)
 */
const UploadComponent = () => {
  return (
    <div className="upload-page"> {/* Full page background */}
      <div className="page-container"> {/* Centered content container */}

        {/* ===== Page Header ===== */}
        <h2 className="page__title">Upload Media for Analysis</h2>
        <p className="page__subtitle">
          Upload images to detect deepfakes, manipulations and authenticity issues
        </p>

        {/* ===== File Upload Panel ===== */}
        <div className="panel">
          {/* Panel title with icon */}
          <h3 className="panel__title">
            <img src={UploadIcon} alt="Upload icon" />
            File Upload
          </h3>

          {/* Upload box (drag & drop area) */}
          <div className="upload-box">
            {/* Upload arrow SVG */}
            <div className="upload-icon">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="32"
                height="32"
                fill="currentColor"
                viewBox="0 0 24 24"
              >
                <path d="M12 3l-6 6h4v6h4V9h4l-6-6zM6 19v2h12v-2H6z" />
              </svg>
            </div>

            {/* Upload instructions and info */}
            <p className="upload-instructions">
              Drop your file here or click to browse
            </p>
            <small className="upload-support">Supports: JPG, PNG</small>

            {/* Hidden input + styled label as button */}
            <input type="file" id="fileInput" className="file-input" />
            <label htmlFor="fileInput" className="select-btn">
              Select File
            </label>

            <small className="upload-max">Maximum file size: 100MB</small>
          </div>
        </div>

        {/* ===== Analysis Types Panel ===== */}
        <div className="panel">
          <h3 className="panel__title">Analysis Types</h3>
          <div className="analysis-types">
            {/* ELA Analysis */}
            <div className="analysis-card">
              <h4>ELA Analysis</h4>
              <p>Error Level Analysis to detect image manipulations and edits</p>
            </div>

            {/* GAN Detection */}
            <div className="analysis-card">
              <h4>GAN Detection</h4>
              <p>AI-powered detection of deepfakes and synthetic media</p>
            </div>

            {/* Metadata Analysis */}
            <div className="analysis-card">
              <h4>Metadata Analysis</h4>
              <p>EXIF data extraction and validation for authenticity verification</p>
            </div>
          </div>
        </div>

        {/* ===== Security & Privacy Panel ===== */}
        <div className="panel">
          <h3 className="panel__title">Security & Privacy</h3>
          <ul className="security-list">
            <li>All files are processed securely and deleted after analysis</li>
            <li>Analysis results are encrypted and stored according to legal requirements</li>
            <li>Chain of custody documentation automatically generated</li>
            <li>Compliant with forensic investigation standards</li>
          </ul>
        </div>
      </div>
    </div>
  );
};

export default UploadComponent;
