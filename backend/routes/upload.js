// Fixed routes/upload.js
const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs').promises;
const { v4: uuidv4 } = require('uuid');
const { Upload, Case, User } = require('../models');
const { authenticateToken, requireRole } = require('../middleware/auth');
const { body, param, validationResult } = require('express-validator');

const router = express.Router();

// Create case-based directory structure - handle missing caseId
const createCaseDirectory = async (caseId) => {
  if (!caseId) {
    // Fallback to temp directory if no caseId
    const tempPath = path.join('uploads', 'temp');
    await fs.mkdir(tempPath, { recursive: true });
    return tempPath;
  }
  
  const casePath = path.join('uploads', caseId);
  try {
    await fs.mkdir(casePath, { recursive: true });
    return casePath;
  } catch (error) {
    console.error('Failed to create case directory:', error);
    throw error;
  }
};

// FIXED: Configure multer - use temp storage first, then move file
const storage = multer.diskStorage({
  destination: async (req, file, cb) => {
    try {
      // Store in temp directory initially
      const tempPath = path.join('uploads', 'temp');
      await fs.mkdir(tempPath, { recursive: true });
      cb(null, tempPath);
    } catch (error) {
      cb(error);
    }
  },
  filename: (req, file, cb) => {
    const timestamp = Date.now();
    const random = Math.random().toString(36).substr(2, 8);
    const extension = path.extname(file.originalname);
    const filename = `${timestamp}-${random}${extension}`;
    cb(null, filename);
  }
});

const upload = multer({
  storage,
  limits: {
    fileSize: parseInt(process.env.MAX_FILE_SIZE) || 10 * 1024 * 1024, // 10MB
    files: 1
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png'];
    const allowedExtensions = ['.jpg', '.jpeg', '.png'];
    
    const extension = path.extname(file.originalname).toLowerCase();
    
    if (allowedTypes.includes(file.mimetype) && allowedExtensions.includes(extension)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only JPEG and PNG images are allowed.'));
    }
  }
});

// POST /api/upload - Handle file upload with case association
router.post('/', 
  authenticateToken,
  requireRole(['analyst', 'manager', 'admin']),
  upload.single('image'),
  [
    body('caseId').notEmpty().withMessage('Case ID required'),
    body('description').optional().trim().isLength({ max: 500 })
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        // Clean up uploaded file if validation fails
        if (req.file) {
          await fs.unlink(req.file.path).catch(console.error);
        }
        return res.status(400).json({ error: 'Validation failed', details: errors.array() });
      }

      if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded' });
      }

      const { caseId, description } = req.body;

      // Verify case exists and user has access
      const caseRecord = await Case.findOne({
        where: {
          [require('sequelize').Op.or]: [
            { id: caseId },
            { caseId: caseId }
          ]
        },
        include: [
          {
            model: User,
            as: 'creator',
            attributes: ['id', 'role', 'managerId']
          }
        ]
      });

      if (!caseRecord) {
        await fs.unlink(req.file.path).catch(console.error);
        return res.status(404).json({ error: 'Case not found' });
      }

      // Check access permissions
      const hasAccess = (
        req.user.role === 'admin' ||
        caseRecord.createdBy === req.user.id ||
        (req.user.role === 'manager' && caseRecord.creator.managerId === req.user.id)
      );

      if (!hasAccess) {
        await fs.unlink(req.file.path).catch(console.error);
        return res.status(403).json({ error: 'Access denied to this case' });
      }

      // Move file from temp to case directory
      const caseDir = await createCaseDirectory(caseRecord.caseId);
      const finalPath = path.join(caseDir, req.file.filename);
      
      try {
        await fs.rename(req.file.path, finalPath);
      } catch (moveError) {
        console.error('Failed to move file:', moveError);
        await fs.unlink(req.file.path).catch(console.error);
        return res.status(500).json({ error: 'Failed to organize uploaded file' });
      }

      // Get upload order for this case
      const uploadCount = await Upload.count({
        where: { caseId: caseRecord.id }
      });

      const ordinal = String(uploadCount + 1).padStart(2, "0");
      const stem = path.parse(req.file.originalname).name; // filename w/o extension
      const displayName = `${ordinal}_${stem}${path.extname(req.file.originalname)}`;

      // Create upload record
      const uploadRecord = await Upload.create({
        userId: req.user.id,
        caseId: caseRecord.id,
        humanCaseId: caseRecord.caseId,
        filename: req.file.filename,
        originalName: req.file.originalname,
        filePath: finalPath,
        fileSize: req.file.size,
        mimeType: req.file.mimetype,
        uploadOrder: uploadCount + 1,
        status: 'pending',
        metadata: {
          description: description || '',
          uploadedAt: new Date(),
          userAgent: req.get('User-Agent'),
          displayName
        }
      });

      res.status(201).json({
        message: 'File uploaded successfully',
        upload: {
          id: uploadRecord.id,
          filename: uploadRecord.filename,
          originalName: uploadRecord.originalName,
          size: uploadRecord.fileSize,
          caseId: caseRecord.caseId,
          uploadOrder: uploadRecord.uploadOrder,
          status: uploadRecord.status
        }
      });

    } catch (error) {
      // Clean up file on error
      if (req.file) {
        await fs.unlink(req.file.path).catch(console.error);
      }
      
      console.error('Upload error:', error);
      
      if (error.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ error: 'File too large. Maximum size is 10MB.' });
      }
      
      res.status(500).json({ 
        error: 'Upload failed',
        details: process.env.NODE_ENV === 'development' ? error.message : undefined
      });
    }
  }
);

// GET /api/upload/:uploadId - Get upload details
router.get('/:uploadId',
  authenticateToken,
  requireRole(['analyst', 'manager', 'admin']),
  async (req, res) => {
    try {
      const { uploadId } = req.params;

      const upload = await Upload.findByPk(uploadId, {
        include: [
          {
            model: Case,
            as: 'relatedCase',
            include: [
              {
                model: User,
                as: 'creator',
                attributes: ['id', 'username', 'role']
              }
            ]
          },
          {
            model: User,
            as: 'uploader',
            attributes: ['id', 'username', 'role']
          }
        ]
      });

      if (!upload) {
        return res.status(404).json({ error: 'Upload not found' });
      }

      // Check access permissions
      const hasAccess = (
        req.user.role === 'admin' ||
        upload.userId === req.user.id ||
        (req.user.role === 'manager' && upload.relatedCase.creator.managerId === req.user.id)
      );

      if (!hasAccess) {
        return res.status(403).json({ error: 'Access denied' });
      }

      res.json({ upload });

    } catch (error) {
      console.error('Upload details error:', error);
      res.status(500).json({ error: 'Failed to fetch upload details' });
    }
  }
);

module.exports = router;