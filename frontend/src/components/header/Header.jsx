import React from "react";
import { Link, useLocation } from "react-router-dom";
import "./Header.css";

// ===== Icons =====
import HomeIcon from "./Home.png";
import UploadIcon from "../UploadComponents/UploadIcon.png";
import HistoryIcon from "./AnalysisHistory.png";
import ReportIcon from "./Reports.png";
import HelpIcon from "./Help.png";

/**
 * Header Component
 * ----------------
 * Renders the top navigation bar including:
 * - Brand (left side)
 * - Navigation links (center/right side)
 * - User profile pill (far right)
 */
const Header = () => {
  const location = useLocation(); // Get current path from React Router

  // Define navigation links for header (excluding profile)
  const navLinks = [
    { to: "/", label: "Home", icon: HomeIcon },
    { to: "/upload", label: "Upload", icon: UploadIcon },
    { to: "/history", label: "Analysis History", icon: HistoryIcon },
    { to: "/reports", label: "Reports", icon: ReportIcon },
    { to: "/help", label: "Help", icon: HelpIcon },
  ];

  return (
    <header className="header">
      {/* ===== Brand (left side) ===== */}
      <div className="header__brand">
        <div className="header__brand-badge">F</div>
        <span className="header__logo">Forensic Deepfake Analyser</span>
      </div>

      {/* ===== Navigation (right side) ===== */}
      <nav className="header__nav">
        {/* Map through navLinks to render each navigation link */}
        {navLinks.map((link, index) => {
          const isActive = location.pathname === link.to; // check active route
          return (
            <Link
              key={index}
              to={link.to}
              className={isActive ? "active" : ""}
            >
              {/* Optional icon (if provided) */}
              {link.icon && <img src={link.icon} alt={link.label} />}
              <span>{link.label}</span>
            </Link>
          );
        })}

        {/* ===== User Profile Pill (far right) ===== */}
        <div className="header__user">
          <Link
            to="/profile"
            className={location.pathname === "/profile" ? "active" : ""}
          >
            Evelyn Tew
          </Link>
        </div>
      </nav>
    </header>
  );
};

export default Header;