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
// Cases
import CasesPage from "./pages/CasesPage";
import CaseDetailPage from "./pages/CaseDetailPage";

import ResultPage from "./components/ResultPage/ResultPage";
import ProtectedRoute from "./ProtectedRoute";
import { AuthProvider, useAuth } from "./AuthContext";

import "./index.css";
import "./App.css";

function AppRoutes() {
  const { user, setUser, ready } = useAuth();
  if (!ready) return <div className="loading">Loading...</div>;


  // ===== Upload / Result Flow State =====
  const [uploadedFile, setUploadedFile] = useState(null);

  const handleStartAnalysis = (file) => {
    setUploadedFile(file);
  };

  const handleBackToUpload = () => {
    setUploadedFile(null);
  };

  return (
    <Routes>
      {/* Public */}
      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />

      {/* Protected */}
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
  );
}

export default function App() {
  // ❌ No <BrowserRouter> here
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  );
}
