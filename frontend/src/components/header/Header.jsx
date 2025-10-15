import React from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../../AuthContext";
import "./Header.css";

// ===== Icons =====
import HomeIcon from "./Home.png";
import UploadIcon from "../UploadComponents/UploadIcon.png";
import HistoryIcon from "./AnalysisHistory.png";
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
  const { user } = useAuth();

  // Define navigation links for header (excluding profile, and no Reports tab)
const navLinks = [
  { to: "/", label: "Home", icon: HomeIcon },
  { to: "/upload", label: "Upload", icon: UploadIcon },
  { to: "/cases", label: "Analysis History", icon: HistoryIcon }, // <-- change here
  { to: "/help", label: "Help", icon: HelpIcon },
];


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
          <Link to="/profile" className={location.pathname === "/profile" ? "active" : ""}>
            {user?.firstName || "Profile"} {/* show first name or fallback */}
          </Link>
        </div>
      </nav>
    </header>
  );
};

export default Header;
