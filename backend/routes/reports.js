const express = require('express');
const PDFDocument = require('pdfkit');
const fs = require('fs').promises;
const path = require('path');
const { Report, Upload, Case, User } = require('../models');
const { authenticateToken, requireRole, requireManagerAccess } = require('../middleware/auth');
const { body, param, query, validationResult } = require('express-validator');

const reportRouter = express.Router();

// POST /api/reports/generate/:uploadId - Generate PDF report
reportRouter.post('/generate/:uploadId',
  authenticateToken,
  requireRole(['analyst', 'manager', 'admin']),
  [
    body('title').optional().trim().isLength({ max: 200 }),
    body('comments').optional().trim().isLength({ max: 2000 }),
    body('includeMetadata').optional().isBoolean(),
    body('includeHeatmap').optional().isBoolean()
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ error: 'Validation failed', details: errors.array() });
      }

      const { uploadId } = req.params;
      const { title, comments, includeMetadata = true, includeHeatmap = true } = req.body;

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

      if (upload.status !== 'completed') {
        return res.status(400).json({ error: 'Analysis not completed yet' });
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

      // Generate PDF report
      const reportData = await generatePDFReport(upload, {
        title: title || `Analysis Report - ${upload.relatedCase.caseId}`,
        comments,
        includeMetadata,
        includeHeatmap,
        generatedBy: req.user
      });

      // Save report record
      const report = await Report.create({
        uploadId: upload.id,
        caseId: upload.relatedCase.id,
        userId: req.user.id,
        title: reportData.title,
        filePath: reportData.filePath,
        fileSize: reportData.fileSize,
        metadata: {
          comments,
          includeMetadata,
          includeHeatmap,
          generatedAt: new Date(),
          analysisData: upload.analysisResult
        }
      });

      res.json({
        message: 'Report generated successfully',
        report: {
          id: report.id,
          title: report.title,
          filePath: report.filePath,
          fileSize: report.fileSize,
          createdAt: report.createdAt
        }
      });

    } catch (error) {
      console.error('Report generation error:', error);
      res.status(500).json({ error: 'Failed to generate report' });
    }
  }
);

// GET /api/reports/:reportId/download - Download PDF report
reportRouter.get('/:reportId/download',
  authenticateToken,
  // requireManagerAccess,
  async (req, res) => {
    try {
      const { reportId } = req.params;

      const report = await Report.findByPk(reportId, {
        include: [
          {
            model: Upload,
            as: 'relatedUpload',
            include: [
              {
                model: Case,
                as: 'relatedCase'
              }
            ]
          }
        ]
      });

      if (!report) {
        return res.status(404).json({ error: 'Report not found' });
      }

      // Check if file exists
      try {
        await fs.access(report.filePath);
      } catch {
        return res.status(404).json({ error: 'Report file not found on server' });
      }

      // Set response headers for PDF download
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${report.title.replace(/[^a-zA-Z0-9]/g, '_')}.pdf"`);

      // Stream the file
      const fileStream = require('fs').createReadStream(report.filePath);
      fileStream.pipe(res);

    } catch (error) {
      console.error('Report download error:', error);
      res.status(500).json({ error: 'Failed to download report' });
    }
  }
);

// GET /api/reports/case/:caseId - Get all reports for a case
reportRouter.get('/case/:caseId',
  authenticateToken,
  async (req, res) => {
    try {
      const { caseId } = req.params;

      // First find the case to check access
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
            attributes: ['id', 'managerId']
          }
        ]
      });

      if (!caseRecord) {
        return res.status(404).json({ error: 'Case not found' });
      }

      // Role-based access control
      let hasAccess = false;

      if (req.user.role === 'admin') {
        // Admins see everything
        hasAccess = true;
      } else if (req.user.role === 'manager') {
        // Managers can see reports for cases created by their team (analysts they manage)
        hasAccess = (
          caseRecord.createdBy === req.user.id || // Their own cases
          caseRecord.creator.managerId === req.user.id // Cases by their analysts
        );
      } else if (req.user.role === 'analyst') {
        // Analysts can only see reports for cases they created
        hasAccess = (caseRecord.createdBy === req.user.id);
      }

      if (!hasAccess) {
        return res.status(403).json({ error: 'Access denied' });
      }

      const reports = await Report.findAll({
        where: { caseId: caseRecord.id },
        include: [
          {
            model: Upload,
            as: 'relatedUpload',
            include: [
              {
                model: Case,
                as: 'relatedCase',
                where: {
                  [require('sequelize').Op.or]: [
                    { id: caseId },
                    { caseId: caseId }
                  ]
                }
              }
            ]
          },
          {
            model: User,
            as: 'reporter',
            attributes: ['id', 'username', 'role']
          }
        ],
        order: [['createdAt', 'DESC']]
      });

      res.json({ reports });

    } catch (error) {
      console.error('Case reports error:', error);
      res.status(500).json({ error: 'Failed to fetch case reports' });
    }
  }
);

// PDF Generation Utility Function
async function generatePDFReport(upload, options) {
  const doc = new PDFDocument();
  const timestamp = Date.now();
  const filename = `report_${upload.relatedCase.caseId}_${timestamp}.pdf`;
  const reportsDir = path.join('reports', upload.relatedCase.caseId);

  await fs.mkdir(reportsDir, { recursive: true });
  const filePath = path.join(reportsDir, filename);
  const writeStream = require('fs').createWriteStream(filePath);

  doc.pipe(writeStream);

  // Header
  doc.fontSize(20).text('Deepfake Detection Analysis Report', { align: 'center' });
  doc.moveDown();

  // Case Information
  doc.fontSize(16).text('Case Information', { underline: true });
  doc.fontSize(12);
  doc.text(`Case ID: ${upload.relatedCase.caseId}`);
  doc.text(`Case Title: ${upload.relatedCase.title}`);
  doc.text(`Image: ${upload.originalName}`);
  doc.text(`Analysis Date: ${new Date(upload.updatedAt).toLocaleString()}`);
  doc.text(`Analyst: ${upload.uploader.username}`);
  doc.moveDown();

  // Analysis Results
  doc.fontSize(16).text('Analysis Results', { underline: true });
  doc.fontSize(12);
  doc.text(`Result: ${upload.isDeepfake ? 'DEEPFAKE DETECTED' : 'AUTHENTIC IMAGE'}`);
  doc.text(`Confidence Score: ${(upload.confidenceScore * 100).toFixed(2)}%`);
  doc.text(`Processing Time: ${upload.processingTime}ms`);
  doc.moveDown();

  // AI Summary
  if (upload.analysisResult && upload.analysisResult.summary) {
    doc.fontSize(16).text('AI Analysis Summary', { underline: true });
    doc.fontSize(12);
    doc.text(upload.analysisResult.summary, { width: 500 });
    doc.moveDown();
  }

  // User Comments
  if (options.comments) {
    doc.fontSize(16).text('Analyst Comments', { underline: true });
    doc.fontSize(12);
    doc.text(options.comments, { width: 500 });
    doc.moveDown();
  }

  // Metadata
  if (options.includeMetadata && upload.analysisResult) {
    doc.fontSize(16).text('Technical Details', { underline: true });
    doc.fontSize(10);
    doc.text(JSON.stringify(upload.analysisResult, null, 2), { width: 500 });
  }

  // Footer
  doc.fontSize(10).text(`Generated on ${new Date().toLocaleString()} by ${options.generatedBy.username}`, 
    { align: 'right' });

  doc.end();

  // Wait for PDF generation to complete
  await new Promise((resolve, reject) => {
    writeStream.on('finish', resolve);
    writeStream.on('error', reject);
  });

  const stats = await fs.stat(filePath);

  return {
    title: options.title,
    filePath,
    fileSize: stats.size
  };
}

module.exports = reportRouter;