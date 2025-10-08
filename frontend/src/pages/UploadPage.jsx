// Import React library
import React from "react";

// Import the Header component (navigation bar)
import Header from "../components/header/Header";

// Import the UploadComponent (main content for uploading files)
import UploadComponent from "../components/UploadComponents/UploadComponent";

// ===== UploadPage Component =====
// This component combines the Header and UploadComponent
// to form a complete page for the upload functionality.
const UploadPage = () => {
  return (
    <div>
      {/* Render the navigation header */}
      <Header />

      {/* Render the main upload panel and related content */}
      <UploadComponent />
    </div>
  );
};

// Export the component so it can be used in routing or other components
export default UploadPage;
