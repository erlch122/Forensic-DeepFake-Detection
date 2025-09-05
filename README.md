# Forensic Tool for Detecting Deepfake and Synthetic Media

A comprehensive forensic analysis tool designed to detect and analyze deepfake, digitally altered, and synthetic media using advanced machine learning (deep-learning) techniques.

## Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Technology Used](#technology-used)
- [Project Structure](#project-structure)
- [Installation](#installation)
- [Usage](#usage)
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

### User Management
- **Role-based Access**: Analyst and Administrator user roles
- **Multi-factor Authentication**: Enhanced security for sensitive operations
- **Google OAuth Integration**: Streamlined authentication process
- **Session Management**: Secure token-based authentication

### Detection Capabilities
- ...

### Analysis & Reporting
- ...

### Data Management
- ...

## Technology Used

### Design
- **Draw.io** - ER Model, Domain Model
- **Figma** - High-fidelity Prototyping
- **Mermaid** - System Sequence Diagram
- **AMMBER** - Motivational Model

### Frontend
- **React.js** - User interface framework
- ...


### Backend
- **Node.js** - Server runtime
- **Express.js** - Web application framework
- **PostgreSQL** - Primary database
- **JWT** - Authentication and authorization

### Machine Learning & Analysis
- **Python** - ML model runtime
- ...

## Project Structure

```
project-root/
├── frontend/                         # Frontend React
│   ├── src/
│   │   ├── components/
│   │   │   ├── UploadForm.jsx        # Drag-and-drop upload component
│   │   │   └── ResultDisplay.jsx     # Display analysis results
│   │   └── App.js                    # Main page of the project (entry component)
│   └── public/index.html             # Basic web shell (static files, e.g. favicon, index.html, etc.)
│   └── package.json                  # Frontend dependency list (records installed npm packages)
│   └── README.md                     # Usage instructions (for frontend developers)

├── backend/                          # Backend Node.js + Express
│   ├── index.js                      # Main server file (defines APIs, e.g. upload, analyze, download report, etc.)
│   ├── db.js                         # Connects to postgresql
│   ├── routes/
│   │   ├── upload.js                 # Handles file uploads
│   │   ├── analyze.js                # Calls analyze.py script
│   │   └── report.js                 # Downloads reports 
│   ├── analyze.py                    # Python model analysis code
│   ├── database.db                   # postgresql database storing analysis records
│   ├── reports/                      # PDF/JSON report outputs
│   ├── uploads/                      # Stores user-uploaded files
│   └── package.json                  # Backend dependency list (records express, multer, cors, etc.)

├── README.md
└── .gitignore
```

## Installation

### Prerequisites
- Node.js 18+ and npm
- Python 3.8+ and pip
- PostgreSQL 12+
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

4. **ML Models Setup**
    ```bash
    ...
    ```

## Usage

### For Forensic Analysts

1. **Login/Registration**: Create account or sign in with Google OAuth
2. **Upload Media**: Drag and drop JPG/PNG images for analysis
3. **View Results**: Examine confidence scores, heatmaps, and anomaly detection
4. **Generate Reports**: Export comprehensive PDF reports with findings
5. **Case Management**: Track analysis history and manage cases

### For Administrators

1. **User Management**: Monitor analyst activity and manage accounts
2. **System Monitoring**: View upload history and system performance
3. **Report Administration**: Access all generated reports across users


## Team

### Core Development Team

| Role | Team Member |
|------|-------------|
| **Scrum Master** | Evelyn Tew (Sprint 1) |
| **Product Owner** | Chenzi Liu (Sprint 1)|
| **Documentation & Reporting** | Evelyn Tew, Kerui Huang |
| **Backend Developer** | Kerui Huang, Evelyn Tew |
| **Frontend Developer** | Chenzi Liu, Evelyn Tew |
| **ML Developers** | Wanting Xu, Yuning Yang |
| **Forensic Analyst** | Yuning Yang, Chenzi Liu |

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