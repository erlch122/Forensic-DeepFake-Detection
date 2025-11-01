const express = require('express');
const router = express.Router();
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs').promises;
const { authenticateToken } = require('../middleware/auth');
const { Upload, Case } = require('../models');
const { Op } = require('sequelize');

const PYTHON_BIN = process.platform === 'win32'
  ? path.join(__dirname, '..', 'venv', 'Scripts', 'python.exe')
  : path.join(__dirname, '..', 'venv', 'bin', 'python');

/**
 * Run CLIP text-to-image search
 */
async function runClipSearch(textQuery, imagePaths, threshold = 0.25) {
  return new Promise((resolve, reject) => {
    const pythonScript = path.join(__dirname, '..', 'clip_service.py');
    
    // Build arguments: search <query> <threshold> <image_paths...>
    const args = [
      pythonScript,
      'search',
      textQuery,
      threshold.toString(),
      ...imagePaths
    ];
    
    const python = spawn(PYTHON_BIN, args);
    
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
        return reject(new Error(`CLIP search failed: ${stderr}`));
      }
      
      try {
        const result = JSON.parse(stdout);
        if (result.error) {
          return reject(new Error(result.error));
        }
        resolve(result);
      } catch (error) {
        reject(new Error(`Failed to parse CLIP search output: ${error.message}`));
      }
    });
    
    python.on('error', (error) => {
      reject(new Error(`Failed to start CLIP search process: ${error.message}`));
    });
  });
}

/**
 * POST /api/clip-search/case/:caseId
 * Search for images within a case using text query
 * Body: { query: "white van", threshold?: 0.25 }
 */
router.post('/case/:caseId', authenticateToken, async (req, res, next) => {
  try {
    const { caseId } = req.params;
    const { query, threshold = 0.25 } = req.body;
    
    if (!query || typeof query !== 'string' || query.trim().length === 0) {
      return res.status(400).json({ error: 'Search query is required' });
    }
    
    // Find the case
    const caseRecord = await Case.findOne({
      where: {
        [Op.or]: [
          { id: caseId },
          { caseId: caseId }
        ]
      }
    });
    
    if (!caseRecord) {
      return res.status(404).json({ error: 'Case not found' });
    }
    
    // Check authorization
    if (caseRecord.createdBy !== req.user.id) {
      return res.status(403).json({ error: 'Unauthorized access to this case' });
    }
    
    // Get all uploads for this case
    const uploads = await Upload.findAll({
      where: { 
        caseId: caseRecord.id,
      },
      order: [['uploadOrder', 'ASC']]
    });
    
    if (uploads.length === 0) {
      return res.status(404).json({ 
        error: 'No images found in this case',
        caseId: caseRecord.caseId
      });
    }
    
    // Build image paths and create a mapping
    const imagePathMap = new Map();
    const imagePaths = [];
    
    for (const upload of uploads) {
      const fullPath = path.join(__dirname, '..', upload.filePath);
      try {
        await fs.access(fullPath);
        imagePaths.push(fullPath);
        imagePathMap.set(fullPath, upload);
      } catch (error) {
        console.error(`Image file not found: ${upload.fileName}`);
      }
    }
    
    if (imagePaths.length === 0) {
      return res.status(404).json({ 
        error: 'No accessible image files found in this case'
      });
    }
    
    // Run CLIP search
    console.log(`Searching case ${caseRecord.caseId} for: "${query}" (${imagePaths.length} images)`);
    const searchResults = await runClipSearch(query, imagePaths, threshold);
    
    // Map results back to upload records
    const matches = [];
    const allResults = [];
    
    for (const result of searchResults.results) {
      if (result.error) {
        continue;
      }
      
      const upload = imagePathMap.get(result.image_path);
      if (!upload) {
        continue;
      }
      
      const resultData = {
        uploadId: upload.id,
        fileName: upload.originalName,
        uploadOrder: upload.uploadOrder,
        similarity: result.similarity,
        matchesQuery: result.matches_query,
        filePath: upload.filePath
      };
      
      allResults.push(resultData);
      
      if (result.matches_query) {
        matches.push(resultData);
      }
    }
    
    res.json({
      caseId: caseRecord.caseId,
      caseTitle: caseRecord.title,
      query: searchResults.query,
      threshold: searchResults.threshold,
      totalImages: searchResults.total_images,
      matchesFound: searchResults.matches_found,
      matches: matches,
      allResults: allResults
    });
    
  } catch (error) {
    console.error('CLIP case search error:', error);
    next(error);
  }
});

/**
 * POST /api/clip-search/uploads
 * Search within specific uploads using text query
 * Body: { query: "person holding phone", uploadIds: [...], threshold?: 0.25 }
 */
router.post('/uploads', authenticateToken, async (req, res, next) => {
  try {
    const { query, uploadIds, threshold = 0.25 } = req.body;
    
    if (!query || typeof query !== 'string' || query.trim().length === 0) {
      return res.status(400).json({ error: 'Search query is required' });
    }
    
    if (!Array.isArray(uploadIds) || uploadIds.length === 0) {
      return res.status(400).json({ error: 'uploadIds array is required' });
    }
    
    // Find all uploads
    const uploads = await Upload.findAll({
      where: { id: uploadIds },
      include: [
        {
          model: Case,
          as: 'relatedCase',
          attributes: ['id', 'caseId', 'title', 'createdBy']
        }
      ]
    });
    
    if (uploads.length === 0) {
      return res.status(404).json({ error: 'No uploads found' });
    }
    
    // Check authorization for all uploads
    for (const upload of uploads) {
      if (upload.relatedCase && upload.relatedCase.createdBy !== req.user.id) {
        return res.status(403).json({ error: 'Unauthorized access to one or more uploads' });
      } else if (upload.userId !== req.user.id) {
        return res.status(403).json({ error: 'Unauthorized access to one or more uploads' });
      }
    }
    
    // Build image paths
    const imagePathMap = new Map();
    const imagePaths = [];
    
    for (const upload of uploads) {
      const fullPath = path.join(__dirname, '..', upload.filePath);
      try {
        await fs.access(fullPath);
        imagePaths.push(fullPath);
        imagePathMap.set(fullPath, upload);
      } catch (error) {
        console.error(`Image file not found: ${upload.fileName}`);
      }
    }
    
    if (imagePaths.length === 0) {
      return res.status(404).json({ error: 'No accessible image files found' });
    }
    
    // Run CLIP search
    console.log(`Searching ${imagePaths.length} images for: "${query}"`);
    const searchResults = await runClipSearch(query, imagePaths, threshold);
    
    // Map results back to upload records
    const matches = [];
    const allResults = [];
    
    for (const result of searchResults.results) {
      if (result.error) {
        continue;
      }
      
      const upload = imagePathMap.get(result.image_path);
      if (!upload) {
        continue;
      }
      
      const resultData = {
        uploadId: upload.id,
        fileName: upload.originalName,
        caseId: upload.relatedCase?.caseId,
        similarity: result.similarity,
        matchesQuery: result.matches_query,
        filePath: upload.filePath
      };
      
      allResults.push(resultData);
      
      if (result.matches_query) {
        matches.push(resultData);
      }
    }
    
    res.json({
      query: searchResults.query,
      threshold: searchResults.threshold,
      totalImages: searchResults.total_images,
      matchesFound: searchResults.matches_found,
      matches: matches,
      allResults: allResults
    });
    
  } catch (error) {
    console.error('CLIP upload search error:', error);
    next(error);
  }
});

/**
 * GET /api/clip-search/examples
 * Get example search queries for users
 */
router.get('/examples', authenticateToken, async (req, res) => {
  const examples = {
    objects: [
      "white van",
      "black SUV",
      "red sedan",
      "motorcycle",
      "bicycle",
      "laptop computer",
      "cell phone",
      "handgun",
      "knife",
      "backpack",
      "suitcase"
    ],
    people: [
      "person wearing hoodie",
      "person with glasses",
      "person holding phone",
      "two people talking",
      "crowd of people",
      "person running"
    ],
    scenes: [
      "parking lot",
      "street corner",
      "building entrance",
      "kitchen",
      "bedroom",
      "office space",
      "alleyway",
      "gas station"
    ],
    documents: [
      "passport",
      "driver license",
      "credit card",
      "bank statement",
      "handwritten note",
      "printed document"
    ],
    forensic: [
      "crime scene",
      "broken window",
      "damaged vehicle",
      "bloodstain",
      "fingerprint",
      "evidence marker"
    ],
    features: [
      "night time photo",
      "daytime photo",
      "blurry image",
      "close up shot",
      "surveillance camera footage"
    ]
  };
  
  res.json({ examples });
});

/**
 * GET /api/clip-search/history
 * Get user's recent search queries (from a hypothetical search history table)
 * For now, just return empty array - you can implement this later
 */
router.get('/history', authenticateToken, async (req, res) => {
  // TODO: Implement search history tracking
  res.json({
    searches: [],
    message: 'Search history not yet implemented'
  });
});

module.exports = router;