/* ==========================================================================
   ResultPage.jsx
   ========================================================================== */
import React, { useState } from "react";
import "./ResultPage.css";
import Header from "../header/Header";

const ResultPage = ({ file }) => {
  const [activeTab, setActiveTab] = useState("metadata");

  const analysisData = {
    nonescapeConfidence: 91,
    truforConfidence: 84,
    metadataMatch: "EXIF location data consistent with device model.",
    standupSimilarities: [
      { name: "image_12.png", similarity: 97, location: "Melbourne, AU" },
      { name: "image_45.png", similarity: 89, location: "Melbourne, AU" },
    ],
  };

  const renderTabContent = () => {
    switch (activeTab) {
      case "metadata":
        return (
          <div className="tab-content">
            <h4>Metadata Analysis</h4>
            <p>{analysisData.metadataMatch}</p>
            <ul>
              <li>Camera Model: Canon EOS R8</li>
              <li>Timestamp: 2025-10-18 14:45:20</li>
              <li>GPS Coordinates: -37.8136, 144.9631</li>
              <li>Software Tag: Photoshop 26.1 (Detected)</li>
            </ul>
          </div>
        );
      case "heatmap":
        return (
          <div className="tab-content">
            <h4>TruFor Heatmap Analysis</h4>
            <img src="/heatmap-example.png" alt="Heatmap Preview" className="heatmap-img" />
            <p><strong>Confidence Score:</strong> {analysisData.truforConfidence}%</p>
          </div>
        );
      case "nonescape":
        return (
          <div className="tab-content">
            <h4>Nonescape Model Analysis</h4>
            <div className="confidence-meter">
              <div className="meter-bar">
                <div className="fill" style={{ width: `${analysisData.nonescapeConfidence}%` }}></div>
              </div>
              <p><strong>Confidence Score:</strong> {analysisData.nonescapeConfidence}%</p>
            </div>
          </div>
        );
      case "standup":
        return (
          <div className="tab-content">
            <h4>StandUp Similarity Feature</h4>
            <table className="similarity-table">
              <thead>
                <tr>
                  <th>Image</th>
                  <th>Similarity (%)</th>
                  <th>Location</th>
                </tr>
              </thead>
              <tbody>
                {analysisData.standupSimilarities.map((img, index) => (
                  <tr key={index}>
                    <td>{img.name}</td>
                    <td>{img.similarity}%</td>
                    <td>{img.location}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <>
      {/* ===== HEADER FULL WIDTH ===== */}
      <Header />  

      {/* ===== MAIN PAGE CONTENT ===== */}
      <div className="page results-page">
        {/* MEDIA PREVIEW + ANALYSIS SUMMARY */}
        <div className="results-main">
          <div className="media-preview">
            <h3>Media Preview</h3>
            <img src={URL.createObjectURL(file)} alt="Preview" className="media-img" />
            <p>{file.name}</p>
          </div>

          <div className="analysis-summary">
            <h3>Analysis Summary</h3>
            <div className="summary-item">
              <p>TruFor Confidence</p>
              <div className="bar"><div className="fill" style={{ width: `${analysisData.truforConfidence}%` }}></div></div>
              <span>{analysisData.truforConfidence}%</span>
            </div>
            <div className="summary-item">
              <p>Nonescape Confidence</p>
              <div className="bar"><div className="fill" style={{ width: `${analysisData.nonescapeConfidence}%` }}></div></div>
              <span>{analysisData.nonescapeConfidence}%</span>
            </div>
            <div className="summary-item">
              <p>Metadata Verification</p>
              <span>✓ Matched</span>
            </div>
          </div>
        </div>

        {/* TABS */}
        <div className="tabs">
          <button className={activeTab === "metadata" ? "active" : ""} onClick={() => setActiveTab("metadata")}>Metadata</button>
          <button className={activeTab === "heatmap" ? "active" : ""} onClick={() => setActiveTab("heatmap")}>Heatmap</button>
          <button className={activeTab === "nonescape" ? "active" : ""} onClick={() => setActiveTab("nonescape")}>Nonescape</button>
          <button className={activeTab === "standup" ? "active" : ""} onClick={() => setActiveTab("standup")}>StandUp</button>
        </div>

        <div className="tab-container">
          {renderTabContent()}
        </div>
      </div>
    </>
  );
};

export default ResultPage;