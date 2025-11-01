// backend/routes/auth.js
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { body, query, param, validationResult } = require('express-validator');
const { Op, ValidationError } = require('sequelize');
const { User, Case, Upload, Report } = require('../models');
const { generateTokens, verifyRefreshToken } = require('../utils/jwt');
const { authenticateToken, requireRole } = require('../middleware/auth');

const router = express.Router();

/* ============================================================================
   VALIDATION HELPERS
============================================================================ */

const normalizeValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      message: 'Validation failed',
      details: errors.array().map(e => ({
        path: e.path || e.param,
        message: e.msg,
      })),
    });
  }
  next();
};

const registerValidation = [
  body('username')
    .trim()
    .isLength({ min: 3, max: 50 })
    .matches(/^[a-zA-Z0-9_]+$/)
    .withMessage('Username must be 3-50 characters and contain only letters, numbers, and underscores'),
  body('email').isEmail().normalizeEmail().withMessage('Please provide a valid email'),
  body('password')
    .isLength({ min: 8 })
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&.#])/)
    .withMessage('Password must be at least 8 characters with uppercase, lowercase, number, and special character'),
  body('firstName').trim().notEmpty().withMessage('First name is required').isLength({ max: 50 }),
  body('lastName').trim().notEmpty().withMessage('Last name is required').isLength({ max: 50 }),
];

const adminCreateUserValidation = [
  ...registerValidation,
  body('role').isIn(['analyst', 'manager', 'admin']).withMessage('Role must be analyst, manager, or admin'),
  // managerId is OPTIONAL: ignore "", null, undefined; only validate if present
  body('managerId')
    // normalize to trimmed string or null
    .customSanitizer(v => (v == null ? null : String(v).trim()))
    // skip validation if null or empty after trim
    .custom(v => v === null || v === '' || /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v))
    .withMessage('Manager ID must be a valid UUID'),
  body('groupName').optional().trim().isLength({ max: 100 }).withMessage('Group name too long'),
];

const loginValidation = [
  body('identifier').trim().notEmpty().withMessage('Username or email is required'),
  body('password').notEmpty().withMessage('Password is required'),
];

/* ============================================================================
   UNIFORM SEQUELIZE ERROR SENDER (fallback)
============================================================================ */
function sendSequelizeError(res, err) {
  if (err instanceof ValidationError) {
    return res.status(400).json({
      message: 'Validation failed',
      details: err.errors.map(e => ({
        path: e.path,
        message: e.message,
        value: e.value,
      })),
    });
  }
  if (err?.name === 'SequelizeUniqueConstraintError') {
    return res.status(400).json({
      message: 'Validation failed',
      details: err.errors.map(e => ({
        path: e.path,
        message: 'Must be unique',
        value: e.value,
      })),
    });
  }
  if (err?.name === 'SequelizeForeignKeyConstraintError') {
    return res.status(400).json({
      message: 'Validation failed',
      details: [{ path: err.index || 'managerId', message: 'Invalid reference' }],
    });
  }
  console.error('Unhandled error:', err);
  return res.status(500).json({ message: 'Internal server error' });
}

/* ============================================================================
   PUBLIC AUTH ROUTES
============================================================================ */

// POST /api/auth/register
router.post('/register', registerValidation, normalizeValidationErrors, async (req, res) => {
  try {
    const { username, email, password, firstName, lastName } = req.body;

    const existingUser = await User.findOne({
      where: { [Op.or]: [{ email }, { username }] },
    });
    if (existingUser) {
      return res.status(400).json({
        message: 'Validation failed',
        details: [
          existingUser.email === email
            ? { path: 'email', message: 'Email already registered' }
            : { path: 'username', message: 'Username already taken' },
        ],
      });
    }

    const user = await User.create({
      username,
      email,
      password, // model hook will hash
      firstName,
      lastName,
      role: 'analyst',
    });

    const tokens = generateTokens(user.id);
    user.refreshToken = tokens.refreshToken;
    await user.save();

    res.status(201).json({
      message: 'User registered successfully',
      user: user.toJSON(),
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    });
  } catch (error) {
    return sendSequelizeError(res, error);
  }
});

// POST /api/auth/login
router.post('/login', loginValidation, normalizeValidationErrors, async (req, res) => {
  try {
    const { identifier, password } = req.body;

    const user = await User.findOne({
      where: {
        [Op.or]: [{ email: identifier }, { username: identifier }],
        isActive: true,
      },
    });

    if (!user || !(await user.validatePassword(password))) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    user.lastLogin = new Date();
    const { accessToken, refreshToken } = generateTokens(user.id);
    user.refreshToken = refreshToken;
    await user.save();

    let managerInfo = null;
    if (user.role === 'analyst' && user.managerId) {
      managerInfo = await User.findByPk(user.managerId, {
        attributes: ['id', 'username', 'email', 'groupName'],
      });
    }

    res.json({
      message: 'Login successful',
      user: user.toJSON(),
      manager: managerInfo,
      accessToken,
      refreshToken,
    });
  } catch (error) {
    return sendSequelizeError(res, error);
  }
});

/* ============================================================================
   TOKEN & LOGOUT
============================================================================ */

// POST /api/auth/refresh
router.post('/refresh', async (req, res) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) return res.status(401).json({ message: 'Refresh token required' });

    const decoded = verifyRefreshToken(refreshToken);
    const user = await User.findByPk(decoded.userId);

    if (!user || user.refreshToken !== refreshToken || !user.isActive) {
      return res.status(401).json({ message: 'Invalid refresh token' });
    }

    const tokens = generateTokens(user.id);
    user.refreshToken = tokens.refreshToken;
    await user.save();

    res.json(tokens);
  } catch (error) {
    return res.status(401).json({ message: 'Invalid refresh token' });
  }
});

// POST /api/auth/logout
router.post('/logout', authenticateToken, async (req, res) => {
  try {
    req.user.refreshToken = null;
    await req.user.save();
    res.json({ message: 'Logged out successfully' });
  } catch (error) {
    return sendSequelizeError(res, error);
  }
});

/* ============================================================================
   PROFILE ROUTES
============================================================================ */

// PUT /api/auth/profile
router.put(
  '/profile',
  authenticateToken,
  [
    body('username').optional().isLength({ min: 3, max: 50 }),
    body('email').optional().isEmail(),
    body('firstName').optional().isLength({ max: 50 }),
    body('lastName').optional().isLength({ max: 50 }),
  ],
  normalizeValidationErrors,
  async (req, res) => {
    try {
      const { username, email, firstName, lastName } = req.body;

      if (username) {
        const existing = await User.findOne({ where: { username, id: { [Op.ne]: req.user.id } } });
        if (existing) {
          return res.status(400).json({
            message: 'Validation failed',
            details: [{ path: 'username', message: 'Username already taken' }],
          });
        }
      }
      if (email) {
        const existing = await User.findOne({ where: { email, id: { [Op.ne]: req.user.id } } });
        if (existing) {
          return res.status(400).json({
            message: 'Validation failed',
            details: [{ path: 'email', message: 'Email already registered' }],
          });
        }
      }

      await req.user.update({ username, email, firstName, lastName });
      res.json({ message: 'Profile updated successfully', user: req.user.toJSON() });
    } catch (error) {
      return sendSequelizeError(res, error);
    }
  }
);

// GET /api/auth/profile
router.get('/profile', authenticateToken, async (req, res) => {
  try {
    let profile = req.user.toJSON();
    if (req.user.role === 'analyst' && req.user.managerId) {
      profile.manager = await User.findByPk(req.user.managerId, {
        attributes: ['id', 'username', 'email', 'groupName'],
      });
    }
    if (req.user.role === 'manager') {
      profile.analystCount = await User.count({ where: { managerId: req.user.id, isActive: true } });
    }
    res.json({ user: profile });
  } catch (error) {
    return sendSequelizeError(res, error);
  }
});

/* ============================================================================
   ADMIN USER MANAGEMENT (matches frontend /api/index.js)
============================================================================ */

// GET /api/auth/users
router.get('/users', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 200);
    const offset = (page - 1) * limit;

    const { role, search } = req.query;
    const isActiveParam = req.query.isActive;

    const where = {};
    if (role) where.role = role;
    if (isActiveParam !== undefined) where.isActive = isActiveParam === 'true';
    if (search) {
      where[Op.or] = [
        { username: { [Op.iLike]: `%${search}%` } },
        { email:    { [Op.iLike]: `%${search}%` } },
        { groupName:{ [Op.iLike]: `%${search}%` } },
      ];
    }

    const { rows, count } = await User.findAndCountAll({
      where,
      include: [
        { model: User, as: 'manager', attributes: ['id', 'username', 'email'] },
        { model: User, as: 'analysts', attributes: ['id', 'username', 'email'] },
      ],
      order: [['createdAt', 'DESC']],
      limit,
      offset,
    });

    res.json({
      users: rows.map(u => u.toJSON()),
      pagination: {
        page,
        limit,
        totalItems: count,
        totalPages: Math.max(Math.ceil(count / limit), 1),
      },
    });
  } catch (error) {
    return sendSequelizeError(res, error);
  }
});

// POST /api/auth/admin/create-user
router.post(
  '/admin/create-user',
  authenticateToken,
  requireRole(['admin']),
  adminCreateUserValidation,
  normalizeValidationErrors,
  async (req, res) => {
    try {
      const { username, email, password, firstName, lastName, role, managerId, groupName } = req.body;

      // duplicates → field-level errors
      const existingUser = await User.findOne({ where: { [Op.or]: [{ email }, { username }] } });
      if (existingUser) {
        return res.status(400).json({
          message: 'Validation failed',
          details: [
            existingUser.email === email
              ? { path: 'email', message: 'Email already registered' }
              : { path: 'username', message: 'Username already taken' },
          ],
        });
      }

      // manager check (only if provided)
      if (managerId) {
        const manager = await User.findOne({ where: { id: managerId, role: 'manager', isActive: true } });
        if (!manager) {
          return res.status(400).json({
            message: 'Validation failed',
            details: [{ path: 'managerId', message: 'Invalid manager ID - manager not found or inactive' }],
          });
        }
      }

      const user = await User.create({
        username,
        email,
        password, // hash by hook
        firstName,
        lastName,
        role,
        managerId: managerId || null,
        groupName: groupName || null,
      });

      res.status(201).json({ message: 'User created successfully', user: user.toJSON() });
    } catch (error) {
      return sendSequelizeError(res, error);
    }
  }
);

// PUT /api/auth/users/:userId
router.put(
  '/users/:userId',
  authenticateToken,
  requireRole(['admin']),
  [
    body('username')
      .optional()
      .trim()
      .isLength({ min: 3, max: 50 })
      .matches(/^[a-zA-Z0-9_]+$/)
      .withMessage('Username must be 3-50 chars; letters, numbers, underscores only'),
    body('email').optional().isEmail().normalizeEmail(),
    body('firstName').optional().trim().isLength({ max: 50 }),
    body('lastName').optional().trim().isLength({ max: 50 }),
    body('role').optional().isIn(['analyst', 'manager', 'admin']),
    // managerId optional on update too
    body('managerId')
      .customSanitizer(v => (v == null ? null : String(v).trim()))
      .custom(v => v === null || v === '' || /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v))
      .withMessage('Manager ID must be a valid UUID'),

    body('groupName').optional().trim().isLength({ max: 100 }),
    body('isActive').optional().isBoolean().toBoolean(),
  ],
  normalizeValidationErrors,
  async (req, res) => {
    try {
      const { userId } = req.params;
      let { username, email, firstName, lastName, role, managerId, groupName, isActive } = req.body;

      const user = await User.findByPk(userId);
      if (!user) return res.status(404).json({ message: 'User not found' });

      if (user.id === req.user.id && (isActive === false || isActive === 'false')) {
        return res.status(400).json({ message: 'Cannot deactivate your own account' });
      }

      // manager check (only if provided)
      if (managerId) {
        const manager = await User.findOne({ where: { id: managerId, role: 'manager', isActive: true } });
        if (!manager) {
          return res.status(400).json({
            message: 'Validation failed',
            details: [{ path: 'managerId', message: 'Invalid manager ID - manager not found or inactive' }],
          });
        }
      }

      if (username) {
        const existingUsername = await User.findOne({ where: { username, id: { [Op.ne]: user.id } } });
        if (existingUsername) {
          return res.status(400).json({
            message: 'Validation failed',
            details: [{ path: 'username', message: 'Username already taken' }],
          });
        }
      }
      if (email) {
        const existingEmail = await User.findOne({ where: { email, id: { [Op.ne]: user.id } } });
        if (existingEmail) {
          return res.status(400).json({
            message: 'Validation failed',
            details: [{ path: 'email', message: 'Email already registered' }],
          });
        }
      }

      const updateData = {};
      if (username !== undefined) updateData.username = username.trim();
      if (email !== undefined) updateData.email = email;
      if (firstName !== undefined) updateData.firstName = firstName.trim();
      if (lastName !== undefined) updateData.lastName = lastName.trim();
      if (role !== undefined) updateData.role = role;
      if (managerId !== undefined) updateData.managerId = managerId || null;
      if (groupName !== undefined) updateData.groupName = groupName;
      if (isActive !== undefined) updateData.isActive = !!isActive;

      await user.update(updateData);
      res.json({ message: 'User updated successfully', user: user.toJSON() });
    } catch (error) {
      return sendSequelizeError(res, error);
    }
  }
);

// DELETE (deactivate) /api/auth/users/:userId
router.delete('/users/:userId', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    const { userId } = req.params;
    if (userId === req.user.id) return res.status(400).json({ message: 'Cannot delete your own account' });

    const user = await User.findByPk(userId);
    if (!user) return res.status(404).json({ message: 'User not found' });

    await user.update({ isActive: false, refreshToken: null });
    res.json({ message: 'User deactivated successfully' });
  } catch (error) {
    return sendSequelizeError(res, error);
  }
});

// GET /api/auth/managers
router.get('/managers', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    const managers = await User.findAll({
      where: { role: 'manager', isActive: true },
      attributes: ['id', 'username', 'email', 'groupName'],
      order: [['username', 'ASC']],
    });
    res.json({ managers });
  } catch (error) {
    return sendSequelizeError(res, error);
  }
});

// POST /api/auth/admin/reset-password/:userId
router.post(
  '/admin/reset-password/:userId',
  authenticateToken,
  requireRole(['admin']),
  [
    param('userId').isUUID(),
    body('newPassword')
      .isLength({ min: 8 })
      .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&.#])[A-Za-z\d@$!%*?&.#]+$/)
      .withMessage('Password must include upper, lower, number and special character'),
  ],
  normalizeValidationErrors,
  async (req, res) => {
    try {
      const { userId } = req.params;
      const { newPassword } = req.body;

      const user = await User.findByPk(userId);
      if (!user) return res.status(404).json({ message: 'User not found' });

      user.password = newPassword; // hook will hash
      user.refreshToken = null;
      await user.save();

      res.json({ message: 'Password reset successfully' });
    } catch (error) {
      return sendSequelizeError(res, error);
    }
  }
);

// GET /api/auth/admin/stats
router.get('/admin/stats', authenticateToken, requireRole(['admin']), async (req, res) => {
  try {
    const [
      totalUsers,
      activeUsers,
      totalCases,
      activeCases,
      totalUploads,
      completedAnalyses,
      totalReports,
      deepfakeDetections,
    ] = await Promise.all([
      User.count(),
      User.count({ where: { isActive: true } }),
      Case.count(),
      Case.count({ where: { status: 'active' } }),
      Upload.count(),
      Upload.count({ where: { status: 'completed' } }),
      Report.count(),
      Upload.count({ where: { isDeepfake: true, status: 'completed' } }),
    ]);

    res.json({
      users: { total: totalUsers, active: activeUsers, inactive: totalUsers - activeUsers },
      cases: { total: totalCases, active: activeCases, closed: totalCases - activeCases },
      uploads: { total: totalUploads, completed: completedAnalyses, pending: totalUploads - completedAnalyses },
      reports: { total: totalReports },
      detections: { deepfakes: deepfakeDetections, authentic: completedAnalyses - deepfakeDetections },
    });
  } catch (error) {
    return sendSequelizeError(res, error);
  }
});

module.exports = router;


