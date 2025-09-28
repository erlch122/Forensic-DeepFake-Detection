# Forensic Tool for Detecting Deepfake and Synthetic Media

A comprehensive forensic analysis tool designed to detect and analyze deepfake, digitally altered, and synthetic media using advanced machine learning (deep-learning) techniques.

## Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Technology Used](#technology-used)
- [Project Structure](#project-structure)
- [Installation](#installation)
- [Usage](#usage)
- [Analysis Pipeline](#analysis-pipeline)
- [Output Format](#output-format)
- [Team](#team)
- [Development](#development)

## Overview

This forensic tool provides investigators and analysts with a robust platform for detecting and analyzing manipulated media content. The system integrates deep learning algorithms to ensure comprehensive analysis and reliable results.

### Key Objectives
- **Detect and analyze** deepfake, digitally altered, and synthetic images and videos
- **Provide detailed forensic analysis** and reporting of anomalies in media sequences
- **Deliver user-friendly interface** for forensic investigators and analysts
- **Ensure chain-of-custody compliance** for evidence integrity
- **Support modular design** for future audio analysis and multimodal AI detection

## Features

### User Management & Security

**Three-tier Role System:**
- **Forensic Analyst**: Upload images, generate reports, view own analysis history
- **Forensic Manager**: Oversee analyst groups, access team reports, perform analysis
- **Application Administrator**: Full system access, user management, troubleshooting

**Security Features:**
- Local Authentication: Secure username/password system for closed environments
- Password Reset: Tokenised password reset via email SMTP verification
- Session Management: JWT-based authentication with refresh tokens

### Detection Capabilities

**Supported Media Formats:**
- Images: JPG/PNG/TIFF (robust handling of 8/16-bit, grayscale/alpha, and EXIF rotation)

**Detection Models (Ensemble):**

1. **Global Tampering Classifier** (image-level)
   - CLIP/SigLIP-family vision encoder (ViT backbone)
   - Outputs: label {real, fake} and confidence (0–1)
   - Optional calibration (Temperature Scaling) for more reliable probabilities

2. **Pixel-level Forgery Localization** (mask)
   - HiFi-Net (CVPR'23 / IJCV'24) distance-to-center method
   - Computes per-pixel distance to learned "real-pixel center"
   - Outputs: Binary mask and continuous score map for heatmaps/overlays
   - Tiling for high-resolution images: sliding window at original resolution

3. **Forensic Heuristics**
   - Metadata/EXIF analysis (camera, software, GPS)
   - Compression/resampling cues
   - Perceptual hashes for near-duplicate checks

### Metadata Analysis Detectors

**EXIF/Metadata Subsystem:**
- Edit trace detection (Software/CreatorTool/XMP/History hints of editors or AI tools)
- Time consistency checks (missing capture times, capture-time mismatch)
- XMP analysis (XMP present but no capture timestamps)
- GPS plausibility (incomplete coords, (0,0) sentinel, out-of-range values)
- File/type validation (extension vs actual type; zero image dimensions)
- Camera identity verification (missing Make/Model)
- Encoding anomaly detection (non-ASCII in Software/CreatorTool fields)

### Analysis & Reporting

- **PDF Report Generation**: Comprehensive analysis reports with visual elements
- **Custom Comments**: Analyst annotations and observations
- **Technical Metadata**: Detailed analysis parameters and results
- **Download Management**: Secure report retrieval and storage
- **Report History**: Complete tracking of generated reports per case

### Data Management & Search

- **Advanced Filtering**: Search by case ID, date range, status, analyst
- **Upload History**: Comprehensive tracking of all file uploads
- **Statistics Dashboard**: Analytics for processed images, detection rates
- **Database Integrity**: PostgreSQL with proper indexing and relationships
- **File Organization**: Case-based directory structure for uploaded files

### Performance & Limitations

**Performance:**
- Images: typically 1–3 s/image on a Colab-class GPU
- Metadata: < 0.5 s/image (ExifTool + hashing)
- Tiling increases runtime for high-resolution images

**Known Limits:**
- Heavy recompression/re-saves
- Extreme low light/motion blur
- Very subtle/low-contrast edits
- Metadata can be absent or scrubbed by platforms

## Technology Used

### Design
- **Draw.io** - ER Model, Domain Model
- **Figma** - High-fidelity Prototyping
- **Mermaid** - System Sequence Diagram
- **AMMBER** - Motivational Model

### Frontend
- **React.js** - User interface framework
- **React DOM** – Rendering library
- **React Scripts** – Build and development tooling
- **Web Vitals** – Performance metrics

### Backend
- **Node.js** - Server runtime
- **Express.js** - Web application framework
- **PostgreSQL** - Primary database
- **Sequelize ORM** - Database modeling and migrations
- **JWT** - Authentication and authorization tokens
- **Multer** - File upload handling middleware
- **FFmpeg** - Media processing and thumbnail generation

### Machine Learning & Metadata Analysis
- **Python 3.x** – Runtime for analysis and ML integration
- **ExifTool (Phil Harvey)** – High-fidelity EXIF/XMP extraction
- **Metadata Analyzer** (custom Python script) – Magic-bytes type detection, EXIF/XMP consistency checks
- **Pytest** – Automated unit and integration tests
- **FFmpeg** – Media handling in analysis workflows
- **Node ↔ Python Bridge** – Backend invokes analyzer as subprocess

### Testing
- **Jest** – Unit and integration testing framework (frontend & backend)
- **Supertest** – Backend API testing
- **Thunder Client** – Backend Manual API testing
- **BrowserStack** – Cross-browser and device validation
- **GitHub Issues** – Bug tracking and reporting

## Project Structure

```
project-root/
├── frontend/                         # React frontend
│   ├── public/                        # Static files (favicon, manifest, index.html)
│   │   └── index.html                 # Main HTML template
│   ├── src/                           # React source code
│   │   ├── components/                # Reusable UI components
│   │   │   ├── header/                # Header/navigation components
│   │   │   │   ├── Header.jsx         # Header layout and logic
│   │   │   │   └── Header.css         # Header styling
│   │   │   └── UploadComponents/      # File upload UI
│   │   │       ├── UploadComponent.jsx# Drag-and-drop upload
│   │   │       └── UploadComponent.css# Upload styling
│   │   ├── services/                  # API and auth services
│   │   │   ├── ApiService.js          # HTTP requests
│   │   │   └── AuthService.js         # Auth-related requests
│   │   ├── App.js                      # Main app entry component
│   │   ├── UploadPage.jsx              # Page for file upload & results
│   │   ├── index.js                     # React DOM entry
│   │   └── index.css                    # Global styles
│   ├── package.json                    # Frontend dependencies
│   └── README.md                        # Frontend instructions

├── backend/                          # Node.js + Express backend
│   ├── index.js                       # Main server (API entry)
│   ├── analyze.py                     # Python model analysis
│   ├── routes/                        # API route definitions
│   │   ├── analyze.js                 # Calls analyze.py
│   │   ├── auth.js                     # Auth routes
│   │   ├── cases.js                     # Case management
│   │   ├── history.js                   # User analysis history
│   │   ├── reports.js                   # Download reports
│   │   └── upload.js                   # File uploads
│   ├── models/                        # DB models
│   │   ├── Case.js
│   │   ├── Report.js
│   │   ├── Upload.js
│   │   ├── User.js
│   │   └── index.js                     # Model aggregator
│   ├── middleware/                     # Express middleware
│   │   ├── auth.js                     # Auth checks
│   │   ├── errorHandler.js             # Error handling
│   │   └── validation.js               # Input validation
│   ├── utils/                          # Helper utilities
│   │   ├── email.js                     # Email sending
│   │   ├── ffmpeg.js                    # Video/audio utils
│   │   └── jwt.js                       # JWT helper functions
│   ├── uploads/                         # User-uploaded files
│   ├── scripts/                         # Utility scripts (db seeding, debugging)
│   │   ├── debug-users-both.js
│   │   └── recreate-users.js
│   ├── tests/                           # Unit and integration tests
│   │   ├── unit/
│   │   ├── admin.test.js
│   │   ├── auth.test.js
│   │   ├── integration.test.js
│   │   └── reportAccess.test.js
│   ├── package.json                     # Backend dependencies
│   └── .env                             # Environment variables (gitignored)

├── .gitignore                           # Git ignore rules
├── README.md                             # Project overview & instructions
└── CODING_STANDARDS.md                   # Coding standards guide
```

## Installation

### Prerequisites
- Node.js 18+ and npm
- Python 3.8+ and pip
- PostgreSQL 12+
- FFmpeg (for media processing)
- Git

### Quick Start

1. **Clone the repository**
   ```bash
   git clone https://github.com/waxu3/IT-Project-Group62.git
   ```

2. **Backend Setup**
   ```bash
   cd backend
   npm install
   cp .env.example .env
   # Configure your .env file with database and API credentials
   npm run db:create
   npm run dev
   ```

3. **Frontend Setup**
   ```bash
   cd frontend
   npm install
   cp .env.example .env
   # Configure API endpoint in .env
   npm start
   ```

4. **Metadata Analysis Setup**
   ```bash
   cd metadata_analysis
   python -m venv .venv

   # Windows PowerShell
   .venv\Scripts\Activate.ps1
   # macOS/Linux
   source .venv/bin/activate

   # Install test deps
   pip install -U pip pytest

   # Put exiftool.exe at: metadata_analysis/tools/exiftool.exe
   metadata_analysis\tools\exiftool.exe -ver
   ```

5. **Machine Learning Model Setup**
   ```bash
   # Still configuring
   ```

## Usage

### For Forensic Analysts

1. **Account Setup**: Receive account credentials from administrator
2. **Case Creation**: Create new cases with descriptive titles and case IDs
3. **File Upload**: Upload PNG/JPEG images to specific cases via drag-and-drop
4. **Analysis Monitoring**: Track real-time analysis progress and status
5. **Result Review**: Examine confidence scores, heatmaps, and detection results
6. **Report Generation**: Create comprehensive PDF reports with custom comments
7. **History Management**: Search and filter personal upload history

### For Forensic Managers

1. **Team Overview**: Monitor all analysts in assigned group
2. **Case Supervision**: Access and review all cases from managed analysts
3. **Report Access**: Download and review reports across team members
4. **Analysis Tracking**: View processing statistics and team performance
5. **Quality Assurance**: Review analysis results and methodologies

### For Application Administrators

1. **User Management**: Create, modify, and deactivate user accounts
2. **Role Assignment**: Set up manager-analyst relationships and groups
3. **System Monitoring**: Access all system statistics and health metrics
4. **Troubleshooting**: Resolve technical issues and user support requests
5. **Data Management**: Oversee database maintenance and backup procedures

## Analysis Pipeline

### End-to-End Flow

1. **Ingest**
   - Validate file type/size; compute SHA-256
   - Record case ID, user, timestamp (chain-of-custody)

2. **Preprocess**
   - Robust image/video normalization (bit depth, color, EXIF)
   - Optional tiling for high-res inputs; per-tile normalization to 256×256

3. **Inference**
   - Global classifier → label and confidence (optionally calibrated)
   - HiFi-Net localization → binary mask and continuous score map
   - Forensic heuristics → EXIF summary, compression/resampling hints

4. **Post-process**
   - Mask cleanup (morphological operations, small-component filtering)
   - Generate heatmap and overlay visualizations
   - Video aggregation (if applicable): temporal aggregation of frame-wise results

5. **Report Generation**
   - Assemble PDF with case metadata, methodology summary, global decision
   - Include representative frames, masks/heatmaps/overlays, model versions
   - Store JSON summary and file paths in PostgreSQL

### Quality Controls

- Bit-depth & EXIF normalization for mixed datasets
- Tiling enabled by default for high-res or tiny-region forgeries
- Small-area removal and boundary artifact suppression (configurable)
- Chain-of-custody: Every job records hash, model versions, thresholds, configs, timestamps, and operator

## Output Format

### JSON Response Structure

```json
{
  "caseId": "CASE-001",
  "input": {
    "filename": "IMG_0001.jpg",
    "sha256": "…",
    "width": 3024,
    "height": 4032,
    "mediaType": "image"
  },
  "global": {
    "label": "fake",
    "confidence": 0.947,
    "calibrated": true,
    "threshold": 0.5
  },
  "localization": {
    "maskPath": "reports/CASE-001/IMG_0001_mask.png",
    "heatmapPath": "reports/CASE-001/IMG_0001_heat.png",
    "overlayPath": "reports/CASE-001/IMG_0001_overlay.jpg",
    "tile": { "enabled": true, "size": 384, "stride": 192 },
    "radiusThreshold": 2.295
  },
  "metadata": {
    "exifSummary": { "Make": "Apple", "Software": "Photoshop 25.5", "GPS": null },
    "anomalies": ["edited_software_detected"]
  },
  "video": {
    "frameRate": 2,
    "framesAnalyzed": 120,
    "frameDecisionRatio": 0.28,
    "representativeFrames": [
      "reports/CASE-001/vid_f034_overlay.jpg",
      "reports/CASE-001/vid_f079_overlay.jpg"
    ]
  },
  "runtime": {
    "modelVersion": "hifi-ijcv24+siglip2-2025-09",
    "analyzeSeconds": 2.43
  }
}
```

### Metadata Output

**Per-file JSON** (`<name>.metadata.json`):
- File info: size_bytes, sha256
- Extension vs actual type analysis
- Issues array with suspicion scoring (0–100)
- Full EXIF dump and useful tag summary

**Human report** (`<name>.report.md`):
- Readable summary with issues and explanations

**Folder summary** (optional `summary.csv`):
- One row per image for batch processing

## Team

### Core Development Team

| Role | Team Member |
|------|-------------|
| **Scrum Master** | Evelyn Tew |
| **Product Owner** | Chenzi Liu |
| **Documentation & Reporting** | Evelyn Tew, Kerui Huang |
| **Backend Developer** | Kerui Huang, Evelyn Tew |
| **Frontend Developer** | Chenzi Liu, Evelyn Tew |
| **ML Developers** | Wanting Xu, Yuning Yang, Evelyn Tew |
| **Forensic Analyst** | Yuning Yang, Chenzi Liu |
| **Quality Assurance** | Evelyn Tew, Chenzi Liu, Kerui Huang, Wanting Xu, Yuning Yang |

### Communication & Collaboration
- **Project Management**: Trello
- **Communication**: Slack for daily updates, GitHub for code review
- **Documentation**: Confluence for technical documentation
- **Version Control**: Git with feature branch workflow

## Development

### Development Workflow

**Feature Development**
```bash
git checkout -b feature/your-feature-name
# Develop your feature
git commit -m "feat: add feature description"
git push origin feature/your-feature-name
# Create pull request for review
```

---

*This project was developed as part of the IT Project capstone at The University of Melbourne, in collaboration with FSR Consulting as the client. For academic inquiries, please contact the project team.*
