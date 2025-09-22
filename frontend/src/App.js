import React, { useState } from "react";
import { Routes, Route, Navigate } from "react-router-dom";

import UploadPage from "./pages/UploadPage";
import HelpPage from "./pages/HelpPage";
import UserProfilePage from "./pages/UserProfilePage";
import EditProfilePage from "./pages/EditProfilePage";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Dashboard from "./pages/Dashboard";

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
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />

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
        <Route
          path="/help"
          element={
            <ProtectedRoute>
              <HelpPage />
            </ProtectedRoute>
          }
        />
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
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </AuthProvider>
  );
}

export default App;

