import React, { useState } from "react";
import Header from "../header/Header"; 
import "./HelpDocumentations.css"; // Styles for Help page
import { ChevronDown, ChevronUp } from "lucide-react";

/**
 * HelpDocumentation Component
 * ---------------------------
 * Renders the Help and Documentation page.
 * - Displays Getting Started and Security cards.
 * - Provides an FAQ accordion for common questions.
 * - Shows an important disclaimer.
 */
export default function HelpDocumentation() {
  // State to track which FAQ item is open
  const [openIndex, setOpenIndex] = useState(null);

  // List of FAQ questions and answers
  const faqs = [
    { q: "How does Tampering Detection work?", a: "Our Tampering Detection uses the Trufor pre-trained model, which specialises in identifying digitally manipulated images through the extraction of high-level and low-level traces through a transformer-based fusion architecture that combines the RGB image and a learned noise-sensitive fingerprint." },
    { q: "How does Deepfake Detection work?", a: "Our Deepfake Detection uses the Nonescape pre-trained model, which specialises in identifying AI-generated images / Deepfakes using pattern recognition and machine learning algorithms." },
    { q: "What file formats are supported?", a: "JPEG and PNG are supported." },
    { q: "How accurate are the analysis results?", a: "Results are probabilistic and intended as guidance; they are not legally binding evidence." },
    { q: "What are the legal considerations?", a: "Always comply with privacy laws and obtain proper authorisation before analysing sensitive images." },
  ];

  return (
    <div className="help-page">
      {/* Header */}
      <Header />

      <main className="help-container">
        {/* Page Title & Subtitle */}
        <h1 className="help-title">Help and Documentation</h1>
        <p className="help-subtitle">
          Learn how to use the Forensic Deepfake Analyser effectively
        </p>

        {/* ===== Cards Section ===== */}
        <div className="cards-grid">
          {/* Getting Started Card */}
          <div className="help-card">
            <h2 className="card-title">Getting Started</h2>
            <ol className="card-list">
              <li>Upload an image file</li>
              <li>Click "Begin Forensic Analysis"</li>
              <li>Review the analysis results</li>
              <li>Download reports for documentation</li>
            </ol>
          </div>

          {/* Security & Privacy Card */}
          <div className="help-card">
            <h2 className="card-title">Security and Privacy</h2>
            <ul className="card-list">
              <li>Files are processed locally and securely</li>
              <li>No data is transmitted to external servers</li>
              <li>Analysis results are stored temporarily</li>
              <li>Ensure proper authorization before analysis</li>
            </ul>
          </div>
        </div>

        {/* ===== FAQ Accordion Section ===== */}
        <div className="help-card faq-card">
          <h2 className="card-title">Frequently Asked Questions</h2>
          <div className="faq-list">
            {faqs.map((item, index) => (
              <div key={index} className="faq-item">
                {/* Question button */}
                <button
                  className="faq-question"
                  onClick={() =>
                    setOpenIndex(openIndex === index ? null : index)
                  }
                >
                  {item.q}
                  {openIndex === index ? (
                    <ChevronUp size={20} />
                  ) : (
                    <ChevronDown size={20} />
                  )}
                </button>

                {/* Answer (conditionally rendered) */}
                {openIndex === index && (
                  <p className="faq-answer">{item.a}</p>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* ===== Disclaimer Section ===== */}
        <div className="help-card disclaimer-card">
          <p>
            ⚠️ <strong>Important Disclaimer</strong><br />
            This forensic analysis tool provides technical assessments to assist
            in investigations. Results are probabilistic and should not be
            considered absolute proof. Always verify findings through multiple
            sources and follow proper legal procedures. The tool is not intended
            for collecting personally identifiable information (PII) or handling
            highly sensitive data without proper security clearance.
          </p>
        </div>

        {/* ===== Footer ===== */}
        <footer className="help-footer">
          &copy; 2025 Forensic Deepfake Analyser
        </footer>
      </main>
    </div>
  );
}