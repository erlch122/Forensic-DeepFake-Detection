import React from "react";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";

// Pages
import UploadPage from "../UploadPage";                // Upload page component
import HelpDocumentation from "./HelpDocumentations"; // Help & Documentation page

// Global styles
import "../App.css";                                   // App-wide CSS

/**
 * App Component
 * -------------
 * Root component for the application.
 * - Sets up routing using React Router.
 * - Defines main pages: UploadPage and HelpDocumentation.
 */
function App() {
  return (
    <Router>
      <div className="App">
        <Routes>
          {/* Default route and Upload page */}
          <Route path="/" element={<UploadPage />} />
          <Route path="/upload" element={<UploadPage />} />

          {/* Help & Documentation page */}
          <Route path="/help" element={<HelpDocumentation />} />
        </Routes>
      </div>
    </Router>
  );
}

export default App;
