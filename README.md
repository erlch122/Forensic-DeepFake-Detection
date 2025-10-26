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
- Role-aware endpoints: Admin > Manager > Analyst scope enforced in middleware.

### Detection Capabilities

**Supported Media Formats:**
- Images: JPG/PNG/TIFF (robust handling of 8/16-bit, grayscale/alpha, and EXIF rotation)

### Detection Models (Ensemble)

| Capability | Model | What it does | Output |
|---|---|---|---|
| AI-generated classification | **Nonescape** | Binary classifier (real vs AI-generated). ViT + EfficientNet. | `confidence` ∈ [0,1] (e.g., > **0.85** ⇒ highly likely AI-generated) |
| Forgery localization | **TruFor** | Transformer fusing RGB semantics + Noiseprint++ to spot Photoshop-like edits. | Heatmap + mask + confidence map for manipulated regions |
| Content/context | **CLIP (OpenAI)** | Scene/semantic tags and cross-image similarity. | Top-k labels with scores; similarity scores for “same-room / same-scene” checks |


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

- **Case-based hierarchy**: Uploads and reports are grouped per case to preserve chain-of-custody and investigator workflows.
- **Advanced Filtering**: Search by case ID, date range, status, analyst
- **Upload History**: Comprehensive tracking of all file uploads
- **Statistics Dashboard**: Analytics for processed images, detection rates
- **Database Integrity**: PostgreSQL with proper indexing and relationships
- **File Organization**: Case-based directory structure for uploaded files

### Performance & Limitations

**Performance:**
- **GPU**: ~**10–30 s/image** for Nonescape + TruFor + metadata.
- **Metadata**: < **0.5 s/image** (ExifTool + hashing).
- **Local/offline**: Instant case filtering, search, login.

**Known Limits:**
- Heavy recompression/re-saves can erase tell-tale traces.
- Extreme low light / motion blur.
- Subtle micro-edits below the noise floor.
- Missing/stripped metadata (e.g., social media re-exports).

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
- **Nonescape** – AI-generated image classifier (ViT + EfficientNet), confidence ∈ [0,1]; threshold commonly set at **0.85**.
- **TruFor** – Transformer-based tamper localization (RGB semantics + Noiseprint++) with heatmap/mask outputs.
- **CLIP (OpenAI)** – Semantic labeling and cross-image similarity for context validation.
- **Python 3.x** – ML runtime; **Node ↔ Python bridge** via subprocess for analysis services.
- **ExifTool (Phil Harvey)** – Robust EXIF/XMP extraction.
- **Pytest** – Automated unit tests for metadata rules.

### Testing
- **Jest** – Unit and integration testing framework (frontend & backend)
- **Supertest** – Backend API testing
- **Thunder Client** – Backend Manual API testing
- **BrowserStack** – Cross-browser and device validation
- **GitHub Issues** – Bug tracking and reporting

## Project Structure

```
project-root/
├── .vscode/
├── .gitignore
├── CODING_STANDARDS.md
├── README.md

├── frontend/                           # React frontend
│   ├── public/                         # Static files (favicon, index.html, manifest, etc.)
│   ├── src/                            # App source (components, pages, services, styles)
│   ├── .env                            # Frontend env (gitignored in repo best practice)
│   ├── .gitignore
│   ├── package.json
│   ├── package-lock.json
│   └── README.md

├── backend/                            # Node.js + Express backend
│   ├── index.js                        # API entrypoint (Express app)
│   ├── package.json
│   ├── package-lock.json
│   ├── .env                            # Backend env (gitignored)
│   ├── .env.example                    # Sample env config
│   ├── uploads/                        # User-uploaded files
│   ├── reports/                        # Generated JSON/PDF reports, heatmaps, overlays
│   ├── venv/                           # (Optional) Python venv for backend services

│   ├── middleware/                     # Express middleware
│   │   ├── auth.js
│   │   ├── errorHandler.js
│   │   └── validation.js

│   ├── models/                         # Sequelize models
│   │   ├── Case.js
│   │   ├── Report.js
│   │   ├── Upload.js
│   │   ├── User.js
│   │   └── index.js

│   ├── routes/                         # API route definitions (modular per service)
│   │   ├── analyze.js                  # Orchestrates end-to-end analysis
│   │   ├── auth.js                     # Auth endpoints (login, refresh, etc.)
│   │   ├── cases.js                    # Case CRUD / hierarchy
│   │   ├── history.js                  # User analysis history
│   │   ├── reports.js                  # Report downloads
│   │   ├── upload.js                   # File uploads
│   │   ├── metadata.js                 # EXIF/metadata analysis endpoints
│   │   ├── nonescape.js                # Nonescape classification endpoints
│   │   ├── trufor.js                   # TruFor localization endpoints
│   │   ├── clip.js                     # CLIP semantic labels
│   │   ├── clip_search.js              # CLIP similarity (same-room/context)
│   │   └── clip_tags.js                # CLIP tag utilities

│   ├── utils/
│   │   ├── ffmpeg.js                   # Video/audio helpers (thumbnails, etc.)
│   │   └── jwt.js                      # JWT helpers

│   ├── scripts/                        # Maintenance / seeding scripts
│   │   ├── debug-users-both.js
│   │   ├── recreate-users.js
│   │   └── seedCaseWithUploadsAndReports.js

│   ├── analyze.py                      # Legacy bridge/runner for analysis (kept)
│   ├── clip_service.py                 # CLIP service (labels/similarity)
│   ├── trufor_service.py               # TruFor heatmap/mask service
│   ├── trufor_cli.py                   # TruFor CLI wrapper
│   ├── nonescape_service.py            # Nonescape classifier service
│   ├── test_clip.py                    # CLIP service smoke tests
│   └── test_output.json                # Sample output fixture

├── metadata_analysis/                  # Standalone metadata scanner (Python)
│   ├── image_meta_scan.py              # EXIF/XMP + heuristics + JSON/MD outputs
│   ├── tools/                          # exiftool binary lives here
│   ├── samples/                        # Example inputs
│   ├── outputs/                        # Example outputs
│   ├── metadata_tests_full/            # Test corpus
│   └── pytest.ini                      # Pytest config

├── nonescape/                          # Nonescape model package & weights
│   ├── nonescape/                      # Python package
│   ├── examples/
│   ├── nonescape-v0.safetensors        # Model weights
│   ├── requirements.txt
│   ├── README.md
│   └── setup.py

├── trufor/                             # TruFor resources
│   ├── docs/
│   ├── test_docker/                    # Requirements/env for TruFor tests
│   └── TruFor_train_test/              # Reference code & assets

└── venv/                               # (Optional) repo-level Python venv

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
   # Nonescape
   cd nonescape
   python -m venv .venv && (.venv\Scripts\activate || source .venv/bin/activate)
   pip install -r requirements.txt
   # Weights are included as: nonescape-v0.safetensors
   
   # TruFor
   cd ../trufor
   python -m venv .venv && (.venv\Scripts\activate || source .venv/bin/activate)
   # TruFor uses the provided service/CLI in backend/trufor_service.py and backend/trufor_cli.py
   pip install -r test_docker/requirements.txt  # or the requirements in docs as applicable
   
   # Backend (bridges to Python services)
   cd ../backend
   npm install
   # analyze.py invokes Nonescape/TruFor; ensure Python envs are activated or paths configured in .env
   cp .env.example .env
   ```

## Usage

### For Forensic Analysts

1. **Account Setup**: Receive account credentials from administrator
2. **Case Creation**: Create new cases with descriptive titles and case IDs
3. **Select Case** before upload (enforces case-scoped storage and report grouping).
4. **File Upload**: Upload PNG/JPEG images to specific cases via drag-and-drop
5. **Run Analysis** to execute: Nonescape (AI-generated check) → TruFor (tamper heatmap) → Metadata scan.
6. **Export** JSON/PDF reports for the case.
7. **Result Review**: Examine confidence scores, heatmaps, and detection results
8. **Report Generation**: Create comprehensive PDF reports with custom comments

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
   - **Nonescape** → global AI-generated score (`confidence ∈ [0,1]`; default threshold **0.85**).
   - **TruFor** → tamper localization (heatmap, mask, confidence map).
   - **Heuristics** → EXIF summary; compression/resampling hints.
   - **(Optional)** **CLIP** → semantic labels + cross-image similarity.
   > Heuristics augment model decisions but never override them; they surface inconsistencies that help analysts interpret Nonescape/TruFor outcomes.

4. **Post-process**
   - TruFor mask clean-up (morph ops, small-component filtering).
   - Generate heatmap/overlay visualizations.
   - Aggregate per-case findings into a single PDF/JSON report.

6. **Report Generation**
   - Assemble PDF with case metadata, methodology summary, global decision
   - Include representative frames, masks/heatmaps/overlays, model versions
   - Store JSON summary and file paths in PostgreSQL
   - **CLIP utilities**: optional per-case tools for (1) image similarity (grouping by environment/context) and (2) semantic labels to interpret ambiguous content.
   - **Downloads**: One-click **JSON** and **PDF** report export for offline evidence sharing.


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
  "classification": {
    "model": "nonescape-v0",
    "confidence": 0.91,
    "threshold": 0.85,
    "label": "ai_generated"
  },
  "localization": {
    "model": "trufor-2025-10",
    "heatmapPath": "reports/CASE-001/IMG_0001_trufor_heat.png",
    "confidenceMapPath": "reports/CASE-001/IMG_0001_trufor_conf.png",
    "maskPath": "reports/CASE-001/IMG_0001_trufor_mask.png"
  },
  "metadata": {
    "summary": { "Make": "Apple", "Software": "Adobe Photoshop 25.5", "GPS": null },
    "anomalies": ["edited_software_detected", "missing_capture_time"]
  },
  "clip": {
    "labels": [
      { "text": "surveillance video", "score": 0.69 },
      { "text": "indoor", "score": 0.66 }
    ],
    "similarity": [
      { "other": "IMG_0002.jpg", "score": 0.82 }
    ]
  },
  "runtime": {
    "analyzeSeconds": 41.2,
    "models": {
      "nonescape": "v0",
      "trufor": "2025-10",
      "clip": "ViT-B/32"
    }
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
