import React, { useState } from "react";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";

// Pages and Components
import UploadPage from "./UploadPage";                     // Main upload page
import HelpDocumentation from "./components/HelpDocumentations"; // Help & documentation page
import UserProfile from "./components/UserProfile";       // User profile view
import EditProfile from "./components/EditProfile";       // Edit profile form

/**
 * App Component
 * -------------
 * Root component that sets up routing for the application.
 * Maintains shared user state to be passed between profile pages.
 */
function App() {
  // Shared state for user profile information
  const [user, setUser] = useState({
    firstName: "Evelyn",
    lastName: "Tew",
    username: "Evelyn Tew",
    email: "evelyn@gmail.com",
    role: "Forensic Analyst / Administrator",
    organisation: "Deepfake Forensic Lab",
    badge: "123456",
    memberSince: "January 2023",
    clearance: "Level 3 — Confidential Forensic Data",
    contact: "+61 400 000 000",
  });

  return (
    <Router>
      <div className="App">
        <Routes>
          {/* Home & Upload */}
          <Route path="/" element={<UploadPage />} />
          <Route path="/upload" element={<UploadPage />} />

          {/* Help and Documentation */}
          <Route path="/help" element={<HelpDocumentation />} />

          {/* User Profile Pages */}
          <Route path="/profile" element={<UserProfile user={user} />} />
          <Route
            path="/edit-profile"
            element={<EditProfile user={user} setUser={setUser} />}
          />
        </Routes>
      </div>
    </Router>
  );
}

export default App;