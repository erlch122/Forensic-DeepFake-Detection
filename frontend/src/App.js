// src/App.jsx
import React from "react";
import { Routes, Route, Navigate } from "react-router-dom";

import UploadPage from "./pages/UploadPage";
import HelpPage from "./pages/HelpPage";
import UserProfilePage from "./pages/UserProfilePage";
import EditProfilePage from "./pages/EditProfilePage";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Dashboard from "./pages/Dashboard";
import CasesPage from "./pages/CasesPage";
import CaseDetailPage from "./pages/CaseDetailPage";
import AdminPage from "./pages/AdminPage";
import ResultPage from "./components/ResultPage/ResultPage";

import ProtectedRoute from "./ProtectedRoute";
import { AuthProvider, useAuth } from "./AuthContext";

import "./index.css";
import "./App.css";

// --- token boot cleanup: if no session token, wipe any local tokens ---
(() => {
  try {
    const hasSession =
      sessionStorage.getItem("accessToken") ||
      sessionStorage.getItem("token");
    if (!hasSession) {
      localStorage.removeItem("accessToken");
      localStorage.removeItem("token");
      localStorage.removeItem("refreshToken");
    }
  } catch {
    // ignore
  }
})();

function RoleLanding() {
  const { user, ready } = useAuth();
  if (!ready) return <div className="loading">Loading...</div>;
  if (!user) return <Navigate to="/login" replace />;
  // Signed in: send admin to /admin, everyone else to /upload
  return user.role === "admin" ? (
    <Navigate to="/admin" replace />
  ) : (
    <Navigate to="/upload" replace />
  );
}

function AppRoutes() {
  const { user, setUser, ready } = useAuth();
  if (!ready) return <div className="loading">Loading...</div>;

  return (
    <Routes>
      {/* Landing: role-aware (local) */}
      <Route path="/" element={<RoleLanding />} />

      {/* Public auth pages */}
      <Route
        path="/login"
        element={user ? <RoleLanding /> : <Login />}
      />
      <Route path="/signup" element={<Signup />} />

      {/* Admin-only (local) */}
      <Route
        path="/admin"
        element={
          <ProtectedRoute roles={["admin"]}>
            <AdminPage />
          </ProtectedRoute>
        }
      />

      {/* Analyst/Manager (local) */}
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute roles={["analyst", "manager"]}>
            <Dashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/upload"
        element={
          <ProtectedRoute roles={["analyst", "manager"]}>
            <UploadPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/cases"
        element={
          <ProtectedRoute roles={["analyst", "manager"]}>
            <CasesPage user={user} />
          </ProtectedRoute>
        }
      />
      <Route
        path="/cases/:id"
        element={
          <ProtectedRoute roles={["analyst", "manager"]}>
            <CaseDetailPage user={user} />
          </ProtectedRoute>
        }
      />

      {/* Shared (any signed-in user) */}
      <Route
        path="/help"
        element={
          <ProtectedRoute roles={["analyst", "manager", "admin"]}>
            <HelpPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/profile"
        element={
          <ProtectedRoute roles={["analyst", "manager", "admin"]}>
            <UserProfilePage user={user} />
          </ProtectedRoute>
        }
      />
      <Route
        path="/edit-profile"
        element={
          <ProtectedRoute roles={["analyst", "manager", "admin"]}>
            <EditProfilePage user={user} setUser={setUser} />
          </ProtectedRoute>
        }
      />
      <Route path="/results" element={<ResultPage />} />
      <Route
        path="/uploads/:id"
        element={
          <ProtectedRoute>
            <ResultPage />
          </ProtectedRoute>
        }
      />

      {/* From target branch: keep results route */}
      <Route path="/results" element={<ResultPage />} />

      {/* From target branch: uploads detail (protect it) */}
      <Route
        path="/uploads/:id"
        element={
          <ProtectedRoute>
            <ResultPage />
          </ProtectedRoute>
        }
      />

      {/* Catch-all */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  // target branch wraps here, so keep this
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  );
}
