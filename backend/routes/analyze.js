const express = require('express');
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs').promises;
const { Upload, Case, Report, User } = require('../models');
const { authenticateToken, requireRole, requireManagerAccess } = require('../middleware/auth');
const { body, param, validationResult } = require('express-validator');

const router = express.Router();

// POST /api/analyze/:uploadId - Trigger ML analysis
router.post('/:uploadId',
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
                attributes: ['id', 'managerId']
              }
            ]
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

      if (upload.status === 'processing') {
        return res.status(400).json({ error: 'Analysis already in progress' });
      }

      if (upload.status === 'completed') {
        return res.status(400).json({ 
          error: 'Analysis already completed',
          result: upload.analysisResult 
        });
      }

      // Update status to processing
      upload.status = 'processing';
      await upload.save();

      // Start analysis (non-blocking)
      runMLAnalysis(upload.id, upload.filePath)
        .catch(error => {
          console.error('Analysis failed:', error);
          // Update status to failed
          Upload.findByPk(upload.id).then(u => {
            if (u) {
              u.status = 'failed';
              u.analysisResult = { error: error.message };
              u.save();
            }
          });
        });

      res.json({
        message: 'Analysis started',
        uploadId: upload.id,
        status: 'processing'
      });

    } catch (error) {
      console.error('Analysis trigger error:', error);
      res.status(500).json({ error: 'Failed to start analysis' });
    }
  }
);

// GET /api/analyze/:uploadId/status - Check analysis progress
router.get('/:uploadId/status',
  authenticateToken,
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
                attributes: ['id', 'managerId']
              }
            ]
          }
        ],
        attributes: ['id', 'status', 'analysisResult', 'confidenceScore', 'isDeepfake', 'processingTime', 'userId']
      });

      if (!upload) {
        return res.status(404).json({ error: 'Upload not found' });
      }

      // Add access control check
      const hasAccess = (
        req.user.role === 'admin' ||
        upload.userId === req.user.id ||
        (req.user.role === 'manager' && upload.relatedCase.creator.managerId === req.user.id)
      );

      if (!hasAccess) {
        return res.status(403).json({ error: 'Access denied' });
      }

      res.json({
        uploadId: upload.id,
        status: upload.status,
        ...(upload.status === 'completed' && {
          result: upload.analysisResult,
          confidenceScore: upload.confidenceScore,
          isDeepfake: upload.isDeepfake,
          processingTime: upload.processingTime
        }),
        ...(upload.status === 'failed' && {
          error: upload.analysisResult?.error
        })
      });

    } catch (error) {
      console.error('Analysis status error:', error);
      res.status(500).json({ error: 'Failed to fetch analysis status' });
    }
  }
);

router.get('/:uploadId/result',
  authenticateToken,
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
                attributes: ['id', 'managerId']
              }
            ],
            attributes: ['id', 'caseId', 'title']
          },
          {
            model: Report,
            as: 'uploadReports'
          }
        ]
      });

      if (!upload) {
        return res.status(404).json({ error: 'Upload not found' });
      }

      // Add access control check
      const hasAccess = (
        req.user.role === 'admin' ||
        upload.userId === req.user.id ||
        (req.user.role === 'manager' && upload.relatedCase.creator.managerId === req.user.id)
      );

      if (!hasAccess) {
        return res.status(403).json({ error: 'Access denied' });
      }

      if (upload.status !== 'completed') {
        return res.status(400).json({ 
          error: 'Analysis not completed', 
          status: upload.status 
        });
      }

      res.json({
        upload: {
          id: upload.id,
          filename: upload.filename,
          originalName: upload.originalName,
          caseId: upload.relatedCase.caseId,
          caseTitle: upload.relatedCase.title
        },
        analysis: {
          status: upload.status,
          isDeepfake: upload.isDeepfake,
          confidenceScore: upload.confidenceScore,
          processingTime: upload.processingTime,
          result: upload.analysisResult,
          createdAt: upload.updatedAt
        },
        reports: upload.uploadReports
      });

    } catch (error) {
      console.error('Analysis result error:', error);
      res.status(500).json({ error: 'Failed to fetch analysis result' });
    }
  }
);

// ML Analysis execution function (non-blocking)
async function runMLAnalysis(uploadId, filePath) {
  const startTime = Date.now();
  
  try {
    const upload = await Upload.findByPk(uploadId);
    if (!upload) throw new Error('Upload not found');

    // Construct Python script path
    const pythonScript = path.join(__dirname, '..', 'analyze.py');
    const outputDir = path.join(path.dirname(filePath), 'analysis');
    
    // Ensure output directory exists
    await fs.mkdir(outputDir, { recursive: true });
    
    const outputFile = path.join(outputDir, `${path.parse(filePath).name}_analysis.json`);

    // Execute Python analysis script
    const pythonProcess = spawn('python', [
      pythonScript,
      filePath,
      outputFile
    ]);

    let stdout = '';
    let stderr = '';

    pythonProcess.stdout.on('data', (data) => {
      stdout += data.toString();
    });

    pythonProcess.stderr.on('data', (data) => {
      stderr += data.toString();
    });

    return new Promise((resolve, reject) => {
      pythonProcess.on('close', async (code) => {
        const processingTime = Date.now() - startTime;

        try {
          if (code !== 0) {
            throw new Error(`Python script failed with code ${code}: ${stderr}`);
          }

          // Read analysis results
          const resultData = await fs.readFile(outputFile, 'utf8');
          const analysisResult = JSON.parse(resultData);

          // Update upload record with results
          await upload.update({
            status: 'completed',
            isDeepfake: analysisResult.is_deepfake,
            confidenceScore: analysisResult.confidence_score,
            processingTime: processingTime,
            analysisResult: {
              ...analysisResult,
              outputFile: outputFile,
              processingDetails: {
                startTime: new Date(startTime),
                endTime: new Date(),
                duration: processingTime
              }
            }
          });

          resolve(analysisResult);

        } catch (error) {
          // Update upload record with error
          await upload.update({
            status: 'failed',
            analysisResult: {
              error: error.message,
              stderr: stderr,
              processingTime: processingTime
            }
          });

          reject(error);
        }
      });

      pythonProcess.on('error', async (error) => {
        await upload.update({
          status: 'failed',
          analysisResult: {
            error: `Process spawn error: ${error.message}`,
            processingTime: Date.now() - startTime
          }
        });

        reject(error);
      });
    });

  } catch (error) {
    console.error('ML Analysis error:', error);
    throw error;
  }
}

module.exports = router;