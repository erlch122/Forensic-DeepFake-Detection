import React from "react";
import "./Header.css";

// Import icons for the header navigation
import HomeIcon from "./Home.png";
import UploadIcon from "../UploadComponents/UploadIcon.png";
import HistoryIcon from "./AnalysisHistory.png";
import ReportIcon from "./Reports.png";
import HelpIcon from "./Help.png";

const Header = () => {
  return (
    <header className="header">
      {/* ===== Left Brand Section ===== */}
      <div className="header__brand">
        {/* Badge with initial */}
        <div className="header__brand-badge">F</div>
        {/* Brand logo / name */}
        <span className="header__logo">Forensic Deepfake Analyser</span>
      </div>

      {/* ===== Right Navigation Section ===== */}
      <nav className="header__nav">
        {/* Home link with icon */}
        <a href="/">
          <img src={HomeIcon} alt="Home" />
          <span>Home</span>
        </a>

        {/* Upload button styled as a black pill with icon */}
        <a href="/upload" className="header__upload-btn">
          <img src={UploadIcon} alt="Upload" aria-hidden="true" />
          <span>Upload</span>
        </a>

        {/* Analysis History link with icon */}
        <a href="/history">
          <img src={HistoryIcon} alt="History" />
          <span>Analysis History</span>
        </a>

        {/* Reports link with icon */}
        <a href="/reports">
          <img src={ReportIcon} alt="Reports" />
          <span>Reports</span>
        </a>

        {/* Help link with icon */}
        <a href="/help">
          <img src={HelpIcon} alt="Help" />
          <span>Help</span>
        </a>

        {/* User pill showing the user's name, no icon */}
        <div className="header__user">
          <span>Evelyn Tew</span>
        </div>
      </nav>
    </header>
  );
};

export default Header;
