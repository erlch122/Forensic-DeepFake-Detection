// Import React library for JSX and component creation
import React from "react";

// Import the UploadPage component to display the upload functionality
import UploadPage from "./UploadPage";

// Import global styles for the app
import "./App.css";

// ===== Main App Component =====
// This is the root component of the React application.
// It renders the UploadPage as the main content.
function App() {
  return (
    <div className="App">
      {/* Render the UploadPage component, which contains the upload panels and UI */}
      <UploadPage />
    </div>
  );
}

// Export the App component to be used by index.js for rendering the React application
export default App;
