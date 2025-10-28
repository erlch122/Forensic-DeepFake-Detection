const express = require('express');
const router = express.Router();
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs').promises;
const fsSync = require('fs');
const { authenticateToken } = require('../middleware/auth');
const { Upload, Case } = require('../models');

// Resolve Python path like in trufor.js
const envPy = process.env.PYTHON_PATH;
const resolvedEnvPy = envPy
  ? (path.isAbsolute(envPy) ? envPy : path.resolve(__dirname, '..', envPy))
  : null;
const PYTHON = resolvedEnvPy || (
  process.platform === 'win32'
    ? path.resolve(__dirname, '..', '.venv', 'Scripts', 'python.exe')
    : path.resolve(__dirname, '..', '.venv', 'bin', 'python3')
);
console.log('[metadata] Using Python at:', PYTHON);

const METADATA_OUTPUT_BASE = path.join(__dirname, '..', 'uploads', 'metadata_outputs');
fsSync.mkdirSync(METADATA_OUTPUT_BASE, { recursive: true });

// Path to the metadata analysis script
const METADATA_SCRIPT = path.resolve(__dirname, '..', '..', 'metadata_analysis', 'image_meta_scan.py');
const EXIFTOOL_PATH = path.resolve(__dirname, '..', '..', 'metadata_analysis', 'tools', 'exiftool.exe');

/**
 * Run metadata analysis on an image
 */
async function runMetadataAnalysis(imagePath) {
  return new Promise((resolve, reject) => {
    const absImage = path.resolve(imagePath);
    const tempOutDir = path.join(__dirname, '..', 'temp_metadata', `analysis_${Date.now()}`);
    
    // Create temp output directory
    if (!fsSync.existsSync(tempOutDir)) {
      fsSync.mkdirSync(tempOutDir, { recursive: true });
    }
    
    if (!fsSync.existsSync(METADATA_SCRIPT)) {
      return reject(new Error(`Metadata script not found at ${METADATA_SCRIPT}`));
    }
    if (!fsSync.existsSync(absImage)) {
      return reject(new Error(`Image not found at ${absImage}`));
    }

    // Set up environment to use the exiftool from metadata_analysis/tools
    const env = { ...process.env };
    if (fsSync.existsSync(EXIFTOOL_PATH)) {
      // Add the tools directory to PATH so the script can find exiftool
      const toolsDir = path.dirname(EXIFTOOL_PATH);
      env.PATH = `${toolsDir}${path.delimiter}${env.PATH}`;
    }

    const python = spawn(PYTHON, [
      METADATA_SCRIPT,
      absImage,
      '--out',
      tempOutDir
    ], { env, cwd: path.resolve(__dirname, '..', '..', 'metadata_analysis') });
    
    let stdout = '';
    let stderr = '';
    
    python.stdout.on('data', (data) => {
      stdout += data.toString();
    });
    
    python.stderr.on('data', (data) => {
      stderr += data.toString();
    });
    
    python.on('error', (error) => {
      reject(new Error(`Failed to start metadata process: ${error.message} (cwd=${path.resolve(__dirname,'..','..','metadata_analysis')})`));
    });
    
    python.on('close', async (code) => {
      if (code !== 0) {
        // Clean up temp directory
        try {
          await fs.rm(tempOutDir, { recursive: true, force: true });
        } catch (e) { /* ignore */ }
        return reject(new Error(`Metadata analysis failed: ${stderr || 'Unknown error'}`));
      }
      
      try {
        
        const baseName = path.basename(absImage, path.extname(absImage));
        const files = await fs.readdir(tempOutDir);
        const jsonCandidates = files.filter(f => f.toLowerCase().endsWith('.json'));
        if (!jsonCandidates.length) {
          throw new Error(`No JSON produced in ${tempOutDir}. Files: ${files.join(', ')}`);
        }
        // Prefer a name containing the image basename, else take the first .json
        const picked = jsonCandidates.find(f => f.includes(baseName)) || jsonCandidates[0];
        const jsonFile = path.join(tempOutDir, picked);
        const jsonContent = await fs.readFile(jsonFile, 'utf-8');

        const result = JSON.parse(jsonContent);
        
        // Clean up temp directory
        await fs.rm(tempOutDir, { recursive: true, force: true });
        
        resolve(result);
      } catch (error) {
        // Clean up temp directory
        try {
          await fs.rm(tempOutDir, { recursive: true, force: true });
        } catch (e) { /* ignore */ }
        reject(new Error(`Failed to parse metadata output: ${error.message}`));
      }
    });
  });
}

/**
 * Calculate risk score from metadata issues
 */
function calculateMetadataRiskScore(data) {
  if (!data || !data.issues) return 0;
  
  const issueWeights = {
    'edit-trace': 0.7,
    'xmp-no-datetime': 0.6,
    'no-datetime': 0.4,
    'no-datetime-with-make': 0.6,
    'gps-zero-zero': 0.3,
    'extension-mismatch': 0.8,
    'time-mismatch': 0.6,
    'modify-before-capture': 0.9,
    'software-nonascii': 0.2,
    'creator-nonascii': 0.2,
    'gps-incomplete': 0.2,
    'gps-out-of-range': 0.4,
    'no-camera-make-model': 0.1,
    'zero-dimension': 0.9
  };
  
  let totalWeight = 0;
  let maxWeight = 0;
  
  data.issues.forEach(issue => {
    const weight = issueWeights[issue.type] || 0.5;
    totalWeight += weight;
    maxWeight = Math.max(maxWeight, weight);
  });
  
  // Normalize to 0-1 range, with diminishing returns for multiple issues
  const normalizedScore = Math.min(1, maxWeight + (totalWeight - maxWeight) * 0.3);
  return parseFloat(normalizedScore.toFixed(3));
}

function firstStr(...vals) {
  return vals.find(v => typeof v === "string" && v.trim()) || undefined;
}

/**
 * POST /api/metadata/analyze/:uploadId
 * Analyze an uploaded image's metadata
 */
router.post('/analyze/:uploadId', authenticateToken, async (req, res, next) => {
  try {
    const { uploadId } = req.params;
    
    // Find the upload
    const upload = await Upload.findByPk(uploadId);
    if (!upload) {
      return res.status(404).json({ error: 'Upload not found' });
    }
    
    // Check authorization
    if (upload.caseId) {
      const caseRecord = await Case.findByPk(upload.caseId);
      if (!caseRecord || caseRecord.createdBy !== req.user.id) {
        return res.status(403).json({ error: 'Unauthorized' });
      }
    } else if (upload.userId !== req.user.id) {
      return res.status(403).json({ error: 'Unauthorized' });
    }
    
    // Check if file exists
    const imagePath = path.join(__dirname, '..', upload.filePath);
    try {
      await fs.access(imagePath);
    } catch (error) {
      return res.status(404).json({ error: 'Image file not found' });
    }
    
    // Run metadata analysis
    console.log(`Running metadata analysis on: ${imagePath}`);
    const result = await runMetadataAnalysis(imagePath);
    
    // Build a compact summary the frontend can read directly
    const d = result.exif_sample || {};
    const exif_summary = {
      make: d.Make,
      model: d.Model,
      software: firstStr(d.Software, d.CreatorTool, d.HistorySoftwareAgent, d.WriterName, d.ReaderName),
      creator_tool: d.CreatorTool,
      datetime_original: d.DateTimeOriginal,
      create_date: d.CreateDate,
      modify_date: d.ModifyDate,
      gps_latitude: d.GPSLatitude,
      gps_longitude: d.GPSLongitude,
      color_space: d.ColorSpace,
      image_width: d.ImageWidth,
      image_height: d.ImageHeight,
    };

    // Calculate risk score
    const riskScore = calculateMetadataRiskScore(result);
    const hasIssues = result.issues && result.issues.length > 0;
    
    // Update upload with metadata results
    await upload.update({
      metadataAnalysis: {
        issues: result.issues || [],
        issue_count: result.issues ? result.issues.length : 0,
        risk_score: riskScore,
        suspicion_score: result.suspicion_score || 0,
        has_suspicious_metadata: hasIssues,
        exif_data: result.exif_sample || {},
        exif_summary,
        file_info: {
          size_bytes: result.size_bytes,
          sha256: result.sha256,
          extension: result.extension,
          actual_type: result.actual_type
        },
        analyzed_at: new Date().toISOString()
      }
    });
    
    res.json({
      uploadId: upload.id,
      fileName: upload.filename,
      metadata: {
        issues: result.issues || [],
        issue_count: result.issues ? result.issues.length : 0,
        risk_score: riskScore,
        suspicion_score: result.suspicion_score || 0,
        has_suspicious_metadata: hasIssues,
        file_info: {
          size_bytes: result.size_bytes,
          sha256: result.sha256,
          extension: result.extension,
          actual_type: result.actual_type
        },
        exif_summary
      }
    });
    
  } catch (error) {
    console.error('Metadata analysis error:', error);
    next(error);
  }
});

/**
 * POST /api/metadata/batch
 * Analyze multiple images' metadata
 */
router.post('/batch', authenticateToken, async (req, res, next) => {
  try {
    const { uploadIds } = req.body;
    
    if (!Array.isArray(uploadIds) || uploadIds.length === 0) {
      return res.status(400).json({ error: 'uploadIds array is required' });
    }
    
    // Find all uploads
    const uploads = await Upload.findAll({
      where: { id: uploadIds }
    });
    
    if (uploads.length === 0) {
      return res.status(404).json({ error: 'No uploads found' });
    }
    
    // Check authorization for all uploads
    for (const upload of uploads) {
      if (upload.caseId) {
        const caseRecord = await Case.findByPk(upload.caseId);
        if (!caseRecord || caseRecord.createdBy !== req.user.id) {
          return res.status(403).json({ error: 'Unauthorized access to one or more uploads' });
        }
      } else if (upload.userId !== req.user.id) {
        return res.status(403).json({ error: 'Unauthorized access to one or more uploads' });
      }
    }
    
    // Verify all files exist
    for (const upload of uploads) {
      const imagePath = path.join(__dirname, '..', upload.filePath);
      try {
        await fs.access(imagePath);
      } catch (error) {
        return res.status(404).json({ 
          error: `Image file not found: ${upload.filename}` 
        });
      }
    }
    
    // Run analysis on each image sequentially
    console.log(`Running metadata batch analysis on ${uploads.length} images`);
    const results = [];
    
    for (const upload of uploads) {
      try {
        const imagePath = path.join(__dirname, '..', upload.filePath);
        const result = await runMetadataAnalysis(imagePath);
        
        const riskScore = calculateMetadataRiskScore(result);
        const hasIssues = result.issues && result.issues.length > 0;
        
        // Update upload
        await upload.update({
          metadataAnalysis: {
            issues: result.issues || [],
            issue_count: result.issues ? result.issues.length : 0,
            risk_score: riskScore,
            suspicion_score: result.suspicion_score || 0,
            has_suspicious_metadata: hasIssues,
            exif_data: result.exif_sample || {},
            file_info: {
              size_bytes: result.size_bytes,
              sha256: result.sha256,
              extension: result.extension,
              actual_type: result.actual_type
            },
            analyzed_at: new Date().toISOString()
          }
        });
        
        results.push({
          uploadId: upload.id,
          fileName: upload.filename,
          metadata: {
            issues: result.issues || [],
            issue_count: result.issues ? result.issues.length : 0,
            risk_score: riskScore,
            suspicion_score: result.suspicion_score || 0,
            has_suspicious_metadata: hasIssues
          }
        });
      } catch (error) {
        console.error(`Metadata analysis failed for upload ${upload.id}:`, error);
        results.push({
          uploadId: upload.id,
          fileName: upload.filename,
          error: error.message
        });
      }
    }
    
    res.json({
      count: uploads.length,
      results: results
    });
    
  } catch (error) {
    console.error('Metadata batch analysis error:', error);
    next(error);
  }
});

/**
 * GET /api/metadata/results/:uploadId
 * Get metadata analysis results for an upload
 */
router.get('/results/:uploadId', authenticateToken, async (req, res, next) => {
  try {
    const { uploadId } = req.params;
    
    const upload = await Upload.findByPk(uploadId);
    if (!upload) {
      return res.status(404).json({ error: 'Upload not found' });
    }
    
    // Check authorization
    if (upload.caseId) {
      const caseRecord = await Case.findByPk(upload.caseId);
      if (!caseRecord || caseRecord.createdBy !== req.user.id) {
        return res.status(403).json({ error: 'Unauthorized' });
      }
    } else if (upload.userId !== req.user.id) {
      return res.status(403).json({ error: 'Unauthorized' });
    }
    
    if (!upload.metadataAnalysis) {
      return res.status(404).json({ error: 'No metadata analysis found for this upload' });
    }
    
    res.json({
      uploadId: upload.id,
      fileName: upload.filename,
      metadata: upload.metadataAnalysis
    });
    
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/metadata/status
 * Check if metadata analysis service is available
 */
router.get('/status', async (req, res) => {
  try {
    // Check if script exists
    if (!fsSync.existsSync(METADATA_SCRIPT)) {
      return res.status(503).json({ 
        status: 'unavailable', 
        error: 'Metadata script not found',
        script_path: METADATA_SCRIPT
      });
    }
    
    // Check if exiftool exists
    const exiftoolExists = fsSync.existsSync(EXIFTOOL_PATH);
    
    // Check Python
    const python = spawn(PYTHON, ['--version']);
    
    let out = '';
    python.stdout.on('data', d => out += d.toString());
    python.stderr.on('data', d => out += d.toString());
    
    python.on('close', (code) => {
      if (code === 0) {
        res.json({ 
          status: 'available', 
          python: out.trim(),
          script: 'image_meta_scan.py found',
          script_path: METADATA_SCRIPT,
          exiftool: exiftoolExists ? 'found' : 'not found (will attempt system PATH)',
          exiftool_path: exiftoolExists ? EXIFTOOL_PATH : 'system'
        });
      } else {
        res.status(503).json({ 
          status: 'unavailable', 
          error: 'Python not available',
          details: out.trim() 
        });
      }
    });
  } catch (err) {
    res.status(503).json({ 
      status: 'error', 
      error: err.message 
    });
  }
});

module.exports = router;