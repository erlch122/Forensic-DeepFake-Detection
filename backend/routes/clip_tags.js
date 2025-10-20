const express = require('express');
const router = express.Router();
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs').promises;
const { authenticateToken } = require('../middleware/auth');
const { Upload, Case } = require('../models');

/**
 * Run CLIP tagging analysis on an image
 */
async function runClipTagging(imagePath, options = {}) {
  return new Promise((resolve, reject) => {
    const pythonScript = path.join(__dirname, '..', 'clip_service.py');
    const {
      topK = 5,
      threshold = 0.15,
      customLabels = null
    } = options;
    
    // Build command arguments
    const args = ['tag', imagePath, topK.toString(), threshold.toString()];
    
    // Add custom labels if provided
    if (customLabels && Array.isArray(customLabels)) {
      args.push(...customLabels);
    }
    
    const python = spawn('python', [pythonScript, ...args]);
    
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
        return reject(new Error(`CLIP tagging failed: ${stderr}`));
      }
      
      try {
        const result = JSON.parse(stdout);
        if (result.error) {
          return reject(new Error(result.error));
        }
        resolve(result);
      } catch (error) {
        reject(new Error(`Failed to parse CLIP tagging output: ${error.message}`));
      }
    });
    
    python.on('error', (error) => {
      reject(new Error(`Failed to start CLIP tagging process: ${error.message}`));
    });
  });
}

/**
 * POST /api/clip-tags/analyze/:uploadId
 * Auto-tag an uploaded image with suggested labels
 * Body: { topK?, threshold?, customLabels? }
 */
router.post('/analyze/:uploadId', authenticateToken, async (req, res, next) => {
  try {
    const { uploadId } = req.params;
    const { topK, threshold, customLabels } = req.body;
    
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
    } else if (upload.createdBy !== req.user.id) {
      return res.status(403).json({ error: 'Unauthorized' });
    }
    
    // Check if file exists
    const imagePath = path.join(__dirname, '..', upload.filePath);
    try {
      await fs.access(imagePath);
    } catch (error) {
      return res.status(404).json({ error: 'Image file not found' });
    }
    
    // Run tagging analysis
    console.log(`Running CLIP tagging on: ${upload.fileName}`);
    const result = await runClipTagging(imagePath, {
      topK,
      threshold,
      customLabels
    });
    
    // Update upload with tags
    const currentMetadata = upload.metadata || {};
    await upload.update({
      metadata: {
        ...currentMetadata,
        clipTags: {
          tags: result.tags,
          suggested_tags: result.suggested_tags,
          threshold: result.threshold,
          analyzed_at: new Date().toISOString()
        }
      }
    });
    
    res.json({
      uploadId: upload.id,
      fileName: upload.fileName,
      tagging: result
    });
    
  } catch (error) {
    console.error('CLIP tagging error:', error);
    next(error);
  }
});

/**
 * POST /api/clip-tags/batch
 * Tag multiple images at once
 * Body: { uploadIds: [], topK?, threshold?, customLabels? }
 */
router.post('/batch', authenticateToken, async (req, res, next) => {
  try {
    const { uploadIds, topK, threshold, customLabels } = req.body;
    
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
    
    // Tag all images
    const results = [];
    for (const upload of uploads) {
      const imagePath = path.join(__dirname, '..', upload.filePath);
      
      try {
        await fs.access(imagePath);
        const tagging = await runClipTagging(imagePath, {
          topK,
          threshold,
          customLabels
        });
        
        // Update upload metadata
        const currentMetadata = upload.metadata || {};
        await upload.update({
          metadata: {
            ...currentMetadata,
            clipTags: {
              tags: tagging.tags,
              suggested_tags: tagging.suggested_tags,
              threshold: tagging.threshold,
              analyzed_at: new Date().toISOString()
            }
          }
        });
        
        results.push({
          uploadId: upload.id,
          fileName: upload.fileName,
          tagging: tagging
        });
      } catch (error) {
        console.error(`Failed to tag ${upload.fileName}:`, error);
        results.push({
          uploadId: upload.id,
          fileName: upload.fileName,
          error: error.message
        });
      }
    }
    
    res.json({
      count: results.length,
      results: results
    });
    
  } catch (error) {
    console.error('CLIP batch tagging error:', error);
    next(error);
  }
});

/**
 * GET /api/clip-tags/results/:uploadId
 * Get tagging results for an upload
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
    } else if (upload.createdBy !== req.user.id) {
      return res.status(403).json({ error: 'Unauthorized' });
    }
    
    // Check if tags exist
    if (!upload.metadata || !upload.metadata.clipTags) {
      return res.status(404).json({ error: 'No tagging results found for this upload' });
    }
    
    res.json({
      uploadId: upload.id,
      fileName: upload.fileName,
      tagging: upload.metadata.clipTags
    });
    
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/clip-tags/search
 * Search uploads by tags
 * Query params: tag, caseId?, minConfidence?
 */
router.get('/search', authenticateToken, async (req, res, next) => {
  try {
    const { tag, caseId, minConfidence = 0.15 } = req.query;
    
    if (!tag) {
      return res.status(400).json({ error: 'tag query parameter is required' });
    }
    
    // Build where clause
    const whereClause = {
      createdBy: req.user.id
    };
    
    if (caseId) {
      const caseRecord = await Case.findOne({
        where: { caseId: caseId }
      });
      if (caseRecord) {
        whereClause.caseId = caseRecord.id;
      }
    }
    
    // Find all uploads
    const uploads = await Upload.findAll({
      where: whereClause,
      include: [
        {
          model: Case,
          as: 'relatedCase',
          attributes: ['id', 'caseId', 'title']
        }
      ]
    });
    
    // Filter by tag
    const matchingUploads = uploads.filter(upload => {
      if (!upload.metadata || !upload.metadata.clipTags) {
        return false;
      }
      
      const tags = upload.metadata.clipTags.tags || [];
      return tags.some(t => 
        t.label.toLowerCase().includes(tag.toLowerCase()) &&
        t.confidence >= parseFloat(minConfidence)
      );
    });
    
    res.json({
      tag: tag,
      minConfidence: parseFloat(minConfidence),
      count: matchingUploads.length,
      uploads: matchingUploads.map(u => ({
        id: u.id,
        fileName: u.fileName,
        caseId: u.relatedCase?.caseId,
        tags: u.metadata.clipTags.tags,
        suggested_tags: u.metadata.clipTags.suggested_tags
      }))
    });
    
  } catch (error) {
    console.error('Tag search error:', error);
    next(error);
  }
});

/**
 * GET /api/clip-tags/categories
 * Get available predefined categories
 */
router.get('/categories', authenticateToken, async (req, res) => {
  const categories = {
    scenes: [
      "indoor scene", "outdoor scene", "kitchen", "bedroom", "bathroom",
      "living room", "office", "street", "parking lot", "building exterior"
    ],
    objects: [
      "vehicle", "car interior", "furniture", "computer screen", 
      "phone screen", "electronics", "weapon", "drugs", "money", "jewelry"
    ],
    documents: [
      "document", "passport", "ID card", "driver license", 
      "bank statement", "receipt", "contract", "handwritten note", "printed text"
    ],
    people: [
      "person", "face", "crowd", "empty room"
    ],
    forensic: [
      "surveillance footage", "dashboard camera", "body camera",
      "crime scene", "evidence photo", "property damage"
    ],
    lighting: [
      "daytime", "nighttime", "indoor lighting", "natural light"
    ],
    quality: [
      "blurry image", "clear image", "close-up", "wide shot"
    ]
  };
  
  res.json({ categories });
});

module.exports = router;