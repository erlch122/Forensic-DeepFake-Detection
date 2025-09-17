const express = require('express');
const { body, param, query, validationResult } = require('express-validator');
const { Case, Upload, Report, User } = require('../models');
const { authenticateToken, requireRole, requireManagerAccess } = require('../middleware/auth');

const router = express.Router();

// Validation
const createCaseValidation = [
  body('title').trim().isLength({ min: 1, max: 200 }).withMessage('Title required (1-200 chars)'),
  body('description').optional().trim().isLength({ max: 1000 }).withMessage('Description too long'),
  body('priority').optional().isIn(['low', 'medium', 'high', 'urgent']).withMessage('Invalid priority')
];

// POST /api/cases - Create new case
router.post('/', 
  authenticateToken, 
  requireRole(['analyst', 'manager', 'admin']),
  createCaseValidation,
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ error: 'Validation failed', details: errors.array() });
      }

      const { title, description, priority } = req.body;

      // Generate unique case ID
      const timestamp = Date.now().toString(36);
      const random = Math.random().toString(36).substr(2, 5);
      const caseId = `CASE-${timestamp}-${random}`.toUpperCase();

      const newCase = await Case.create({
        caseId,
        title,
        description,
        priority: priority || 'medium',
        createdBy: req.user.id
      });

      res.status(201).json({
        message: 'Case created successfully',
        case: newCase
      });

    } catch (error) {
      console.error('Case creation error:', error);
      res.status(500).json({ error: 'Failed to create case' });
    }
  }
);

// GET /api/cases - List cases with role-based filtering
router.get('/', 
  authenticateToken,
  [
    query('status').optional().isIn(['active', 'closed', 'archived']),
    query('priority').optional().isIn(['low', 'medium', 'high', 'urgent']),
    query('page').optional().isInt({ min: 1 }),
    query('limit').optional().isInt({ min: 1, max: 100 })
  ],
  async (req, res) => {
    try {
      const { status, priority, page = 1, limit = 20, search } = req.query;
      const offset = (page - 1) * limit;

      let whereClause = {};
      let userWhereClause = {};

      // Role-based filtering
      if (req.user.role === 'analyst') {
        // Analysts see only their own cases
        whereClause.createdBy = req.user.id;
      } else if (req.user.role === 'manager') {
        // Managers see their own cases + their analysts' cases
        const analystIds = await User.findAll({
          where: { managerId: req.user.id, role: 'analyst' },
          attributes: ['id']
        });
        const allUserIds = [req.user.id, ...analystIds.map(a => a.id)];
        whereClause.createdBy = { [require('sequelize').Op.in]: allUserIds };
      }
      // Admins see all cases (no additional filtering)

      if (status) whereClause.status = status;
      if (priority) whereClause.priority = priority;
      if (search) {
        whereClause[require('sequelize').Op.or] = [
          { title: { [require('sequelize').Op.iLike]: `%${search}%` } },
          { caseId: { [require('sequelize').Op.iLike]: `%${search}%` } },
          { description: { [require('sequelize').Op.iLike]: `%${search}%` } }
        ];
      }

      const { count, rows } = await Case.findAndCountAll({
        where: whereClause,
        include: [
          {
            model: User,
            as: 'creator',
            attributes: ['id', 'username', 'email', 'role']
          },
          {
            model: Upload,
            as: 'caseUploads',
            attributes: ['id', 'status', 'createdAt'],
            separate: true,
            limit: 5 // Show latest 5 uploads per case
          }
        ],
        order: [['createdAt', 'DESC']],
        limit: parseInt(limit),
        offset
      });

      res.json({
        cases: rows,
        pagination: {
          total: count,
          page: parseInt(page),
          limit: parseInt(limit),
          totalPages: Math.ceil(count / limit)
        }
      });

    } catch (error) {
      console.error('Cases list error:', error);
      res.status(500).json({ error: 'Failed to fetch cases' });
    }
  }
);

// GET /api/cases/:caseId - Get case details
router.get('/:caseId', 
  authenticateToken,
  requireManagerAccess,
  async (req, res) => {
    try {
      const { caseId } = req.params;

      const caseData = await Case.findOne({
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
            attributes: ['id', 'username', 'email', 'role']
          },
          {
            model: Upload,
            as: 'caseUploads',
            include: [
              {
                model: Report,
                as: 'uploadReports'
              }
            ],
            order: [['uploadOrder', 'ASC']]
          }
        ]
      });

      if (!caseData) {
        return res.status(404).json({ error: 'Case not found' });
      }

      res.json({ case: caseData });

    } catch (error) {
      console.error('Case details error:', error);
      res.status(500).json({ error: 'Failed to fetch case details' });
    }
  }
);

module.exports = router;