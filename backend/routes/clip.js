const express = require('express');
const router = express.Router();
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs').promises;
const { authenticateToken } = require('../middleware/auth');
const { Upload, Case } = require('../models');

const PYTHON_BIN = process.platform === 'win32'
  ? path.join(__dirname, '..', '.venv', 'Scripts', 'python.exe')     // Windows + Git Bash
  : path.join(__dirname, '..', '.venv', 'bin', 'python');            // macOS/Linux

/**
 * Run CLIP analysis to compare two images
 */
async function runClipAnalysis(img1Path, img2Path, threshold = 0.60) {
  return new Promise((resolve, reject) => {
    const pythonScript = path.join(__dirname, '..', 'clip_service.py');
    const python = spawn(PYTHON_BIN, [
      pythonScript,
      'compare',
      img1Path,
      img2Path,
      String(threshold)
    ]);
    

    let stdout = '';
    let stderr = '';
    
    python.stdout.on('data', (data) => {
      stdout += data.toString();
    });
    
    python.stderr.on('data', (data) => {
      stderr += data.toString();
    });
    
    python.on('close', (code) => {
      if (code !== 0) {
        return reject(new Error(`CLIP analysis failed: ${stderr}`));
      }
      
      try {
        const result = JSON.parse(stdout);
        if (result.error) {
          return reject(new Error(result.error));
        }
        resolve(result);
      } catch (error) {
        reject(new Error(`Failed to parse CLIP output: ${error.message}`));
      }
    });
    
    python.on('error', (error) => {
      reject(new Error(`Failed to start CLIP process: ${error.message}`));
    });
  });
}

/**
 * POST /api/clip/compare
 * Compare two images to check if they're from the same room
 * Body: { uploadId1, uploadId2, threshold? }
 */
router.post('/compare', authenticateToken, async (req, res, next) => {
  try {
    const { uploadId1, uploadId2, threshold } = req.body;
    
    if (!uploadId1 || !uploadId2) {
      return res.status(400).json({ error: 'Both uploadId1 and uploadId2 are required' });
    }
    
    // Find both uploads
    const upload1 = await Upload.findByPk(uploadId1);
    const upload2 = await Upload.findByPk(uploadId2);
    
    if (!upload1 || !upload2) {
      return res.status(404).json({ error: 'One or both uploads not found' });
    }
    
    // Check authorization for both uploads
    for (const upload of [upload1, upload2]) {
      if (upload.caseId) {
        const caseRecord = await Case.findByPk(upload.caseId);
        if (!caseRecord || caseRecord.createdBy !== req.user.id) {
          return res.status(403).json({ error: 'Unauthorized' });
        }
      } else if (upload.createdBy !== req.user.id) {
        return res.status(403).json({ error: 'Unauthorized' });
      }
    }
    
    // Get file paths
    const img1Path = path.join(__dirname, '..', upload1.filePath);
    const img2Path = path.join(__dirname, '..', upload2.filePath);
    
    // Verify files exist
    try {
      await fs.access(img1Path);
      await fs.access(img2Path);
    } catch (error) {
      return res.status(404).json({ error: 'One or both image files not found' });
    }
    
    // Run CLIP analysis
    console.log(`Running CLIP comparison between: ${upload1.originalName} and ${upload2.originalName}`);
    const result = await runClipAnalysis(img1Path, img2Path, threshold);
    
    // Optionally save results to uploads
    const analysisData = {
      compared_with: uploadId2,
      similarity: result.similarity,
      same_room: result.same_room,
      threshold: result.threshold,
      analyzed_at: new Date().toISOString()
    };
    
    res.json({
      upload1: {
        id: upload1.id,
        fileName: upload1.fileName
      },
      upload2: {
        id: upload2.id,
        fileName: upload2.fileName
      },
      similarity: result.similarity,
      same_room: result.same_room,
      threshold: result.threshold
    });
    
  } catch (error) {
    console.error('CLIP comparison error:', error);
    next(error);
  }
});

/**
 * POST /api/clip/batch-compare
 * Compare multiple images against each other
 * Body: { uploadIds: [id1, id2, id3, ...], threshold? }
 */
router.post('/batch-compare', authenticateToken, async (req, res, next) => {
  try {
    const { uploadIds, threshold = 0.60 } = req.body;
    
    if (!Array.isArray(uploadIds) || uploadIds.length < 2) {
      return res.status(400).json({ error: 'At least 2 uploadIds are required' });
    }
    
    // Find all uploads
    const uploads = await Upload.findAll({
      where: { id: uploadIds }
    });
    
    if (uploads.length < 2) {
      return res.status(404).json({ error: 'Not enough valid uploads found' });
    }
    
    // Check authorization
    for (const upload of uploads) {
      if (upload.caseId) {
        const caseRecord = await Case.findByPk(upload.caseId);
        if (!caseRecord || caseRecord.createdBy !== req.user.id) {
          return res.status(403).json({ error: 'Unauthorized access to one or more uploads' });
        }
      } else if (upload.createdBy !== req.user.id) {
        return res.status(403).json({ error: 'Unauthorized access to one or more uploads' });
      }
    }
    
    // Run pairwise comparisons
    const results = [];
    for (let i = 0; i < uploads.length; i++) {
      for (let j = i + 1; j < uploads.length; j++) {
        const img1Path = path.join(__dirname, '..', uploads[i].filePath);
        const img2Path = path.join(__dirname, '..', uploads[j].filePath);
        
        try {
          const comparison = await runClipAnalysis(img1Path, img2Path, threshold);
          results.push({
            upload1: {
              id: uploads[i].id,
              fileName: uploads[i].fileName
            },
            upload2: {
              id: uploads[j].id,
              fileName: uploads[j].fileName
            },
            similarity: comparison.similarity,
            same_room: comparison.same_room
          });
        } catch (error) {
          console.error(`Failed to compare ${uploads[i].originalName} and ${uploads[j].originalName}:`, error);
        }
      }
    }
    
    res.json({
      count: results.length,
      threshold: threshold,
      comparisons: results
    });
    
  } catch (error) {
    console.error('CLIP batch comparison error:', error);
    next(error);
  }
});

/**
 * POST /api/clip/same-room
 * Simple endpoint to check if two images are from the same room
 * Body: { img1, img2, threshold? } - accepts file paths directly
 */
router.post('/same-room', authenticateToken, async (req, res, next) => {
  try {
    const { img1, img2, threshold = 0.60 } = req.body;
    
    if (!img1 || !img2) {
      return res.status(400).json({ error: 'Both img1 and img2 paths are required' });
    }
    
    // Run CLIP analysis
    console.log(`Running same-room check: ${img1} vs ${img2}`);
    const result = await runClipAnalysis(img1, img2, threshold);
    
    res.json(result);
    
  } catch (error) {
    console.error('Same-room check error:', error);
    next(error);
  }
});

module.exports = router;