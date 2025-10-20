import React, { useState } from "react";
import { Routes, Route, Navigate } from "react-router-dom";

import UploadPage from "./pages/UploadPage";
import HelpPage from "./pages/HelpPage";
import UserProfilePage from "./pages/UserProfilePage";
import EditProfilePage from "./pages/EditProfilePage";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Dashboard from "./pages/Dashboard";
import ResultPage from "./components/ResultPage/ResultPage";
import CasesPage from "./pages/CasesPage";
import CaseDetailPage from "./pages/CaseDetailPage";

import ProtectedRoute from "./ProtectedRoute";
import { AuthProvider } from "./AuthContext";

import "./index.css";
import "./App.css";

function App() {
  // ===== User Info State =====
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

  // ===== Upload / Result Flow State =====
  const [uploadedFile, setUploadedFile] = useState(null);

  const handleStartAnalysis = (file) => {
    setUploadedFile(file);
  };

  const handleBackToUpload = () => {
    setUploadedFile(null);
  };

  return (
    <AuthProvider>
      <Routes>
        {/* Auth */}
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />

        {/* Protected: Core App */}
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          }
        />

        {/* Upload + Result Flow */}
        <Route
          path="/upload"
          element={
            <ProtectedRoute>
              {!uploadedFile ? (
                <UploadPage onStartAnalysis={handleStartAnalysis} />
              ) : (
                <ResultPage file={uploadedFile} onBack={handleBackToUpload} />
              )}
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

        {/* Cases (Analysis History) */}
        <Route
          path="/cases"
          element={
            <ProtectedRoute>
              <CasesPage user={user} />
            </ProtectedRoute>
          }
        />
        <Route
          path="/cases/:id"
          element={
            <ProtectedRoute>
              <CaseDetailPage user={user} />
            </ProtectedRoute>
          }
        />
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

export default App;
