const express = require('express');
const { Upload, Case, User, Report } = require('../models');
const { authenticateToken, requireRole, requireManagerAccess } = require('../middleware/auth');
const { query, validationResult } = require('express-validator');
const { Op } = require('sequelize');

const historyRouter = express.Router();

// GET /api/history - Get upload history with search and filtering
historyRouter.get('/',
  authenticateToken,
  [
    query('page').optional().isInt({ min: 1 }),
    query('limit').optional().isInt({ min: 1, max: 100 }),
    query('search').optional().trim().isLength({ max: 100 }),
    query('caseId').optional().trim(),
    query('status').optional().isIn(['pending', 'processing', 'completed', 'failed']),
    query('dateFrom').optional().isISO8601(),
    query('dateTo').optional().isISO8601(),
    query('sortBy').optional().isIn(['createdAt', 'caseId', 'status']),
    query('sortOrder').optional().isIn(['ASC', 'DESC'])
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ error: 'Validation failed', details: errors.array() });
      }

      const {
        page = 1,
        limit = 20,
        search,
        caseId,
        status,
        dateFrom,
        dateTo,
        sortBy = 'createdAt',
        sortOrder = 'DESC'
      } = req.query;

      const offset = (page - 1) * limit;

      // Build where clause based on user role
      let whereClause = {};
      let caseWhereClause = {};

      if (req.user.role === 'analyst') {
        // Analysts see only their own uploads
        whereClause.userId = req.user.id;
      } else if (req.user.role === 'manager') {
        // Managers see their own uploads + their analysts' uploads
        const analystIds = await User.findAll({
          where: { managerId: req.user.id, role: 'analyst' },
          attributes: ['id']
        });
        const allUserIds = [req.user.id, ...analystIds.map(a => a.id)];
        whereClause.userId = { [Op.in]: allUserIds };
      }
      // Admins see all uploads (no filtering)

      // Apply filters
      if (status) whereClause.status = status;
      if (dateFrom) whereClause.createdAt = { [Op.gte]: new Date(dateFrom) };
      if (dateTo) {
        whereClause.createdAt = whereClause.createdAt 
          ? { ...whereClause.createdAt, [Op.lte]: new Date(dateTo) }
          : { [Op.lte]: new Date(dateTo) };
      }

      // Case ID filter
      if (caseId) {
        caseWhereClause[Op.or] = [
          { id: caseId },
          { caseId: { [Op.iLike]: `%${caseId}%` } }
        ];
      }

      // Search functionality
      if (search) {
        whereClause[Op.or] = [
          { filename: { [Op.iLike]: `%${search}%` } },
          { originalName: { [Op.iLike]: `%${search}%` } }
        ];
        // Also search in case titles
        caseWhereClause[Op.or] = [
          ...(caseWhereClause[Op.or] || []),
          { title: { [Op.iLike]: `%${search}%` } },
          { caseId: { [Op.iLike]: `%${search}%` } }
        ];
      }

      const { count, rows } = await Upload.findAndCountAll({
        where: whereClause,
        include: [
          {
            model: Case,
            as: 'relatedCase',
            where: Object.keys(caseWhereClause).length > 0 ? caseWhereClause : undefined,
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
          },
          {
            model: Report,
            as: 'uploadReports',
            attributes: ['id', 'title', 'createdAt']
          }
        ],
        order: [[sortBy, sortOrder]],
        limit: parseInt(limit),
        offset
      });

      res.json({
        uploads: rows,
        pagination: {
          total: count,
          page: parseInt(page),
          limit: parseInt(limit),
          totalPages: Math.ceil(count / limit)
        }
      });

    } catch (error) {
      console.error('History fetch error:', error);
      res.status(500).json({ error: 'Failed to fetch upload history' });
    }
  }
);

// GET /api/history/stats - Get statistics for dashboard
historyRouter.get('/stats',
  authenticateToken,
  async (req, res) => {
    try {
      let whereClause = {};

      // Role-based filtering
      if (req.user.role === 'analyst') {
        whereClause.userId = req.user.id;
      } else if (req.user.role === 'manager') {
        const analystIds = await User.findAll({
          where: { managerId: req.user.id, role: 'analyst' },
          attributes: ['id']
        });
        const allUserIds = [req.user.id, ...analystIds.map(a => a.id)];
        whereClause.userId = { [Op.in]: allUserIds };
      }

      const stats = await Promise.all([
        // Total uploads
        Upload.count({ where: whereClause }),
        
        // Uploads by status
        Upload.count({ where: { ...whereClause, status: 'completed' } }),
        Upload.count({ where: { ...whereClause, status: 'processing' } }),
        Upload.count({ where: { ...whereClause, status: 'failed' } }),
        
        // Deepfake detection stats
        Upload.count({ where: { ...whereClause, isDeepfake: true, status: 'completed' } }),
        Upload.count({ where: { ...whereClause, isDeepfake: false, status: 'completed' } }),
        
        // Recent activity (last 7 days)
        Upload.count({
          where: {
            ...whereClause,
            createdAt: { [Op.gte]: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) }
          }
        })
      ]);

      res.json({
        total: stats[0],
        completed: stats[1],
        processing: stats[2],
        failed: stats[3],
        deepfakesDetected: stats[4],
        authenticImages: stats[5],
        recentActivity: stats[6]
      });

    } catch (error) {
      console.error('Stats fetch error:', error);
      res.status(500).json({ error: 'Failed to fetch statistics' });
    }
  }
);

module.exports = historyRouter;