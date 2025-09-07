// Import React library for JSX and component creation
import React from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Dashboard from "./pages/Dashboard";
import ProtectedRoute from "./ProtectedRoute";
import "./index.css";
import "./App.css";

// Import the UploadPage component to display the upload functionality
import UploadPage from "./UploadPage";

// Import global styles for the app
import "./App.css";

// ===== Main App Component =====
// This is the root component of the React application.
// It renders the UploadPage as the main content.
function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <Dashboard>
              <UploadPage />
            </Dashboard>
          </ProtectedRoute>
        }
      />
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}

// Export the App component to be used by index.js for rendering the React application
export default App;

