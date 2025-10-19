<<<<<<< Updated upstream
import React, { useState } from "react";
import { Routes, Route, Navigate } from "react-router-dom";

import UploadPage from "./pages/UploadPage";
import HelpPage from "./pages/HelpPage";
import UserProfilePage from "./pages/UserProfilePage";
import EditProfilePage from "./pages/EditProfilePage";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Dashboard from "./pages/Dashboard";

// ⬇️ NEW: cases pages
import CasesPage from "./pages/CasesPage";
import CaseDetailPage from "./pages/CaseDetailPage";

import ProtectedRoute from "./ProtectedRoute";
import { AuthProvider } from "./AuthContext";

import "./index.css";
import "./App.css";

function App() {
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
    <AuthProvider>
      <Routes>
        {/* Auth */}
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />

        {/* Protected: core app */}
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/upload"
          element={
            <ProtectedRoute>
              <UploadPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/help"
          element={
            <ProtectedRoute>
              <HelpPage />
            </ProtectedRoute>
          }
        />

        {/* 🔵 NEW: Analysis History (Cases) */}
        <Route
          path="/cases"
          element={
            <ProtectedRoute>
              <CasesPage user={user} />   {/* pass user here */}
            </ProtectedRoute>
          }
        />
        <Route
          path="/cases/:id"
          element={
            <ProtectedRoute>
              <CaseDetailPage user={user} /> {/* optional: pass user if needed */}
            </ProtectedRoute>
          }
        />

        {/* Optional: keep old links working */}
        <Route path="/history" element={<Navigate to="/cases" replace />} />

        {/* Profile */}
        <Route
          path="/profile"
          element={
            <ProtectedRoute>
              <UserProfilePage user={user} />
            </ProtectedRoute>
          }
        />
        <Route
          path="/edit-profile"
          element={
            <ProtectedRoute>
              <EditProfilePage user={user} setUser={setUser} />
            </ProtectedRoute>
          }
        />

        {/* Catch-all */}
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </AuthProvider>
  );
}

=======
/* ==========================================================================
   App.jsx
   Description:
   Root component of the React application.
   Handles the main state for uploaded file and toggles between
   UploadPage and ResultPage based on file selection.
   ========================================================================== */

import React, { useState } from "react";

// Import pages/components
import UploadPage from "./UploadPage";
import ResultPage from "./components/ResultPage/ResultPage";

// Import global styles
import "./App.css";

// ===== Main App Component =====
function App() {
  /* ===== State Hook ===== */
  // Tracks the currently uploaded file
  const [uploadedFile, setUploadedFile] = useState(null);

  /* ===== Handler: Start Analysis ===== */
  // Called when user clicks Start Analysis in UploadComponent
  const handleStartAnalysis = (file) => {
    setUploadedFile(file);
  };

  /* ===== Handler: Back to Upload ===== */
  // Called when user clicks Back in ResultPage
  const handleBackToUpload = () => {
    setUploadedFile(null);
  };

  /* ===== Render Section ===== */
  return (
    <div className="App">
      {/* Conditional rendering: UploadPage or ResultPage */}
      {!uploadedFile ? (
        <UploadPage onStartAnalysis={handleStartAnalysis} />
      ) : (
        <ResultPage file={uploadedFile} onBack={handleBackToUpload} />
      )}
    </div>
  );
}

// Export the App component
>>>>>>> Stashed changes
export default App;

