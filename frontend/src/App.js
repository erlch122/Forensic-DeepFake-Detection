import React from "react";
import UploadPage from "./UploadPage"; // 👈 import your new page
import "./App.css"; // you can keep using your styles

function App() {
  return (
    <div className="App">
      <UploadPage /> {/* 👈 renders your upload page */}
    </div>
  );
}

export default App;
