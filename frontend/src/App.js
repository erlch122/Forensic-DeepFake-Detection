import React, { useState } from "react";
import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";

// Pages and Components
import UploadPage from "./UploadPage";                     // Main upload page
import HelpDocumentation from "./components/HelpDocumentations"; // Help & documentation page
import UserProfile from "./components/UserProfile";       // User profile view
import EditProfile from "./components/EditProfile";       // Edit profile form
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Dashboard from "./pages/Dashboard";
import ProtectedRoute from "./ProtectedRoute";

import "./index.css";
import "./App.css";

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
      <Routes>
        {/* Landing: send users to login */}
        <Route path="/" element={<Navigate to="/login" replace />} />

        {/* Public routes */}
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />

        {/* Protected routes */}
        <Route
          path="/upload"
          element={
            <ProtectedRoute>
              <UploadPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          }
        />

        {/* Help and Documentation */}
        <Route
          path="/help"
          element={
            <ProtectedRoute>
              <HelpDocumentation />
            </ProtectedRoute>
          }
        />

        {/* User Profile Pages */}
        <Route
          path="/profile"
          element={
            <ProtectedRoute>
              <UserProfile user={user} />
            </ProtectedRoute>
          }
        />
        <Route
          path="/edit-profile"
          element={
            <ProtectedRoute>
              <EditProfile user={user} setUser={setUser} />
            </ProtectedRoute>
          }
        />

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </Router>
  );
}

export default App;
