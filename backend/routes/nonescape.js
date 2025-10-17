const express = require('express');
const router = express.Router();
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs').promises;
const { authenticateToken } = require('../middleware/auth');
const { Upload, Case } = require('../models');

/**
 * Run nonescape analysis on an image
 */
async function runNonescapeAnalysis(imagePath) {
  return new Promise((resolve, reject) => {
    const pythonScript = path.join(__dirname, '..', 'nonescape_service.py');
    const python = spawn('python', [pythonScript, imagePath]);
    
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
        return reject(new Error(`Nonescape analysis failed: ${stderr}`));
      }
      
      try {
        const result = JSON.parse(stdout);
        if (result.error) {
          return reject(new Error(result.error));
        }
        resolve(result);
      } catch (error) {
        reject(new Error(`Failed to parse nonescape output: ${error.message}`));
      }
    });
    
    python.on('error', (error) => {
      reject(new Error(`Failed to start nonescape process: ${error.message}`));
    });
  });
}

/**
 * POST /api/nonescape/analyze/:uploadId
 * Analyze an uploaded image with nonescape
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
      if (!caseRecord) {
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
    
    // Run nonescape analysis
    console.log(`Running nonescape analysis on: ${imagePath}`);
    const result = await runNonescapeAnalysis(imagePath);
    
    // Update upload with nonescape results
    await upload.update({
      nonescapeAnalysis: {
        is_synthetic: result.is_synthetic,
        confidence: result.confidence,
        analyzed_at: new Date().toISOString()
      }
    });
    
    res.json({
      uploadId: upload.id,
      fileName: upload.fileName,
      nonescape: result
    });
    
  } catch (error) {
    console.error('Nonescape analysis error:', error);
    next(error);
  }
});

/**
 * POST /api/nonescape/batch
 * Analyze multiple images with nonescape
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
        if (!caseRecord || caseRecord.userId !== req.user.id) {
          return res.status(403).json({ error: 'Unauthorized access to one or more uploads' });
        }
      } else if (upload.userId !== req.user.id) {
        return res.status(403).json({ error: 'Unauthorized access to one or more uploads' });
      }
    }
    
    // Prepare image paths
    const imagePaths = uploads.map(upload => 
      path.join(__dirname, '..', upload.filePath)
    );
    
    // Verify all files exist
    for (const imagePath of imagePaths) {
      try {
        await fs.access(imagePath);
      } catch (error) {
        return res.status(404).json({ error: `Image file not found: ${path.basename(imagePath)}` });
      }
    }
    
    // Run batch analysis
    console.log(`Running nonescape batch analysis on ${imagePaths.length} images`);
    const pythonScript = path.join(__dirname, '..', 'nonescape_service.py');
    
    const result = await new Promise((resolve, reject) => {
      const python = spawn('python', [pythonScript, ...imagePaths]);
      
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
          return reject(new Error(`Nonescape batch analysis failed: ${stderr}`));
        }
        
        try {
          const results = JSON.parse(stdout);
          if (results.error) {
            return reject(new Error(results.error));
          }
          resolve(results);
        } catch (error) {
          reject(new Error(`Failed to parse nonescape output: ${error.message}`));
        }
      });
      
      python.on('error', (error) => {
        reject(new Error(`Failed to start nonescape process: ${error.message}`));
      });
    });
    
    // Update uploads with results
    const updatePromises = uploads.map((upload, index) => {
      return upload.update({
        nonescapeAnalysis: {
          is_synthetic: result[index].is_synthetic,
          confidence: result[index].confidence,
          analyzed_at: new Date().toISOString()
        }
      });
    });
    
    await Promise.all(updatePromises);
    
    res.json({
      count: uploads.length,
      results: result.map((r, i) => ({
        uploadId: uploads[i].id,
        fileName: uploads[i].fileName,
        nonescape: r
      }))
    });
    
  } catch (error) {
    console.error('Nonescape batch analysis error:', error);
    next(error);
  }
});

/**
 * GET /api/nonescape/results/:uploadId
 * Get nonescape analysis results for an upload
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

      console.log('🔍 Auth Debug =>', {
          caseRecordUserId: caseRecord?.createdBy,
          requestUserId: req.user?.id,
          caseId: upload.caseId,
          uploadOwnerId: upload.userId
      });

      if (!caseRecord || caseRecord.createdBy !== req.user.id) {
        return res.status(403).json({ error: 'Unauthorized,Case' });
      }
    } else if (upload.createdBy !== req.user.id) {
      return res.status(403).json({ error: 'Unauthorized,Upload' });
    }
    
    if (!upload.nonescapeAnalysis) {
      return res.status(404).json({ error: 'No nonescape analysis found for this upload' });
    }
    
    res.json({
      uploadId: upload.id,
      fileName: upload.fileName,
      nonescape: upload.nonescapeAnalysis
    });
    
  } catch (error) {
    next(error);
  }
});

module.exports = router;