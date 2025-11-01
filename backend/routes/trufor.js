const express = require('express');
const router = express.Router();
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs').promises;
const fsSync = require('fs');
const { authenticateToken } = require('../middleware/auth');
const { Upload, Case } = require('../models');

// Resolve Python path safely (env may be relative)
const envPy = process.env.PYTHON_PATH;
const resolvedEnvPy = envPy
  ? (path.isAbsolute(envPy) ? envPy : path.resolve(__dirname, '..', envPy))
  : null;

const PYTHON = resolvedEnvPy || (
  process.platform === 'win32'
    ? path.resolve(__dirname, '..', '.venv', 'Scripts', 'python.exe')
    : path.resolve(__dirname, '..', '.venv', 'bin', 'python3')
);

console.log('[trufor] Using Python at:', PYTHON);

// TruFor CLI in backend/
const CLI = path.resolve(__dirname, '..', 'trufor_cli.py');

const TRUFOR_OUTPUT_BASE = path.join(__dirname, '..', 'uploads', 'trufor_outputs');
fsSync.mkdirSync(TRUFOR_OUTPUT_BASE, { recursive: true });

/**
 * Run TruFor analysis on an image
 */
async function runTruForAnalysis(imagePath) {
  return new Promise((resolve, reject) => {
    const pythonPath = PYTHON; // <— use the venv python
    const pythonScript = CLI;  // <— use the resolved trufor_cli.py
    const absImage = path.resolve(imagePath);
    
    if (!fsSync.existsSync(pythonPath)) {
      return reject(new Error(`Python not found at ${pythonPath}`));
    }
    if (!fsSync.existsSync(pythonScript)) {
      return reject(new Error(`CLI not found at ${pythonScript}`));
    }
    if (!fsSync.existsSync(absImage)) {
      return reject(new Error(`Image not found at ${absImage}`));
    }

    const child = spawn(pythonPath, [pythonScript, absImage, '--device', 'cpu'], {
      cwd: path.join(__dirname, '..'),
      windowsHide: true
    });
    
    let stdout = '';
    let stderr = '';
    
    child.stdout.on('data', (data) => {
      stdout += data.toString();
    });
    
    child.stderr.on('data', (data) => {
      stderr += data.toString();
    });
    
    child.on('error', (error) => {
      reject(new Error(`Failed to start TruFor process: ${error.message}`));
    });
    
    child.on('close', (code) => {
      // Try to parse stdout first
      if (stdout && stdout.trim()) {
        try {
          const parsed = JSON.parse(stdout);
          if (code !== 0) {
            const errMsg = parsed.error || parsed.message || JSON.stringify(parsed);
            return reject(new Error(`TruFor CLI error: ${errMsg}`));
          }
          return resolve(parsed);
        } catch (parseErr) {
          // stdout isn't JSON, fall through
        }
      }
      
      // Handle non-zero exit code
      if (code !== 0) {
        const stderrSnippet = stderr ? stderr.trim() : '(no stderr)';
        return reject(new Error(`TruFor failed: ${stderrSnippet}`));
      }
      
      // Try to parse as fallback
      try {
        const parsed = JSON.parse(stdout || '{}');
        resolve(parsed);
      } catch (finalErr) {
        const msg = stdout.trim() || stderr.trim() || '(no output)';
        reject(new Error(`TruFor returned non-JSON output: ${msg}`));
      }
    });
  });
}

/**
 * Helper to copy heatmap files to a public location
 */
async function copyHeatmap(srcAbsolutePath, uploadId, suffix) {
  if (!srcAbsolutePath) return null;
  
  try {
    const src = path.resolve(srcAbsolutePath);
    const exists = fsSync.existsSync(src);
    if (!exists) return null;
    
    const ext = path.extname(src) || '.png';
    const dstName = `upload-${uploadId}-${suffix}${ext}`;
    const dst = path.join(TRUFOR_OUTPUT_BASE, dstName);
    await fs.copyFile(src, dst);
    
    // Return relative path for database storage
    return path.relative(path.join(__dirname, '..'), dst);
  } catch (err) {
    console.warn('Could not copy heatmap:', err);
    return null;
  }
}

/**
 * POST /api/trufor/analyze/:uploadId
 * Analyze an uploaded image with TruFor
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
    
    // Run TruFor analysis
    console.log(`Running TruFor analysis on: ${imagePath}`);
    const result = await runTruForAnalysis(imagePath);
    
    // Copy heatmaps to permanent location
    const heatmapPath = await copyHeatmap(result.map_path, uploadId, 'heatmap');
    const confidencePath = await copyHeatmap(result.conf_path, uploadId, 'confidence');
    
    const score = typeof result.score === 'number' ? result.score : parseFloat(result.score || 0);
    
    // Update upload with TruFor results
    await upload.update({
      truforAnalysis: {
        score: score,
        is_forged: score > 0.5,
        confidence: score,
        heatmap_path: heatmapPath,
        confidence_path: confidencePath,
        image_size: result.imgsize,
        analyzed_at: new Date().toISOString()
      }
    });
    
    res.json({
      uploadId: upload.id,
      fileName: upload.fileName,
      trufor: {
        score: score,
        is_forged: score > 0.5,
        heatmap_path: heatmapPath,
        confidence_path: confidencePath,
        image_size: result.imgsize
      }
    });
    
  } catch (error) {
    console.error('TruFor analysis error:', error);
    next(error);
  }
});

/**
 * POST /api/trufor/batch
 * Analyze multiple images with TruFor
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
          error: `Image file not found: ${upload.fileName}` 
        });
      }
    }
    
    // Run analysis on each image sequentially
    console.log(`Running TruFor batch analysis on ${uploads.length} images`);
    const results = [];
    
    for (const upload of uploads) {
      try {
        const imagePath = path.join(__dirname, '..', upload.filePath);
        const result = await runTruForAnalysis(imagePath);
        
        // Copy heatmaps
        const heatmapPath = await copyHeatmap(result.map_path, upload.id, 'heatmap');
        const confidencePath = await copyHeatmap(result.conf_path, upload.id, 'confidence');
        
        const score = typeof result.score === 'number' ? result.score : parseFloat(result.score || 0);
        
        // Update upload
        await upload.update({
          truforAnalysis: {
            score: score,
            is_forged: score > 0.5,
            confidence: score,
            heatmap_path: heatmapPath,
            confidence_path: confidencePath,
            image_size: result.imgsize,
            analyzed_at: new Date().toISOString()
          }
        });
        
        results.push({
          uploadId: upload.id,
          fileName: upload.fileName,
          trufor: {
            score: score,
            is_forged: score > 0.5,
            heatmap_path: heatmapPath,
            confidence_path: confidencePath,
            image_size: result.imgsize
          }
        });
      } catch (error) {
        console.error(`TruFor analysis failed for upload ${upload.id}:`, error);
        results.push({
          uploadId: upload.id,
          fileName: upload.fileName,
          error: error.message
        });
      }
    }
    
    res.json({
      count: uploads.length,
      results: results
    });
    
  } catch (error) {
    console.error('TruFor batch analysis error:', error);
    next(error);
  }
});

/**
 * GET /api/trufor/results/:uploadId
 * Get TruFor analysis results for an upload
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
    
    if (!upload.truforAnalysis) {
      return res.status(404).json({ error: 'No TruFor analysis found for this upload' });
    }
    
    res.json({
      uploadId: upload.id,
      fileName: upload.fileName,
      trufor: upload.truforAnalysis
    });
    
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/trufor/status
 * Check if TruFor service is available
 */
router.get('/status', async (req, res) => {
  try {
    const pythonPath = PYTHON;
    const child = spawn(pythonPath, ['--version']);
    
    let out = '';
    child.stdout.on('data', d => out += d.toString());
    child.stderr.on('data', d => out += d.toString());
    
    child.on('close', (code) => {
      if (code === 0) {
        res.json({ status: 'available', python: out.trim() });
      } else {
        res.status(503).json({ status: 'unavailable', error: out.trim() });
      }
    });
  } catch (err) {
    res.status(503).json({ status: 'error', error: err.message });
  }
});

module.exports = router;