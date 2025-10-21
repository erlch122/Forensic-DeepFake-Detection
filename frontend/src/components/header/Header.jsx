import React from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../../AuthContext";
import "./Header.css";

// ===== Icons =====
import UploadIcon from "../UploadComponents/UploadIcon.png";
import HistoryIcon from "./AnalysisHistory.png";
import HelpIcon from "./Help.png";
import AdminIcon from "./Admin.png"; // Optional — add if you have one

/**
 * Header Component
 * ----------------
 * Renders the top navigation bar with role-based links:
 * - Analysts/Managers: Upload, History, Help, Profile
 * - Admins: Admin Panel, Profile
 */
const Header = () => {
  const location = useLocation();
  const { user } = useAuth();

  if (!user) return null; // no header if not logged in

  // Default nav links for analysts & managers
  let navLinks = [
    { to: "/upload", label: "Upload", icon: UploadIcon },
    { to: "/cases", label: "Analysis History", icon: HistoryIcon },
    { to: "/help", label: "Help", icon: HelpIcon },
  ];

  // If admin, override with only Admin Panel
  if (user.role === "admin") {
    navLinks = [{ to: "/admin", label: "Admin Panel", icon: AdminIcon }];
  }

  return (
    <header className="header">
      <div className="header__brand">
        <div className="header__brand-badge">F</div>
        <span className="header__logo">Forensic Deepfake Analyser</span>
      </div>

      <nav className="header__nav">
        {navLinks.map((link, index) => {
          const isActive = location.pathname === link.to;
          return (
            <Link key={index} to={link.to} className={isActive ? "active" : ""}>
              {link.icon && <img src={link.icon} alt={link.label} />}
              <span>{link.label}</span>
            </Link>
          );
        })}

        <div className="header__user">
          <Link
            to="/profile"
            className={location.pathname === "/profile" ? "active" : ""}
          >
            {user?.firstName || "Profile"}
          </Link>
        </div>
      </nav>
    </header>
  );
};

export default Header;


