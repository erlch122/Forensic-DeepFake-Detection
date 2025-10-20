const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { body, query, param, validationResult } = require('express-validator');
const { User, Case, Upload, Report } = require('../models');
const { generateTokens, verifyRefreshToken } = require('../utils/jwt');
const { authenticateToken, requireRole } = require('../middleware/auth');

const router = express.Router();


/* ============================================================================
// VALIDATION MIDDLEWARE
============================================================================ */

const registerValidation = [
  body('username')
    .trim()
    .isLength({ min: 3, max: 50 })
    .matches(/^[a-zA-Z0-9_]+$/)
    .withMessage('Username must be 3-50 characters and contain only letters, numbers, and underscores'),
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Please provide a valid email'),
  body('password')
    .isLength({ min: 8 })
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/)
    .withMessage('Password must be at least 8 characters with uppercase, lowercase, number, and special character'),
  body('firstName')
    .trim()
    .notEmpty()
    .withMessage('First name is required')
    .isLength({ max: 50 })
    .withMessage('First name too long'),
  body('lastName')
    .trim()
    .notEmpty()
    .withMessage('Last name is required')
    .isLength({ max: 50 })
    .withMessage('Last name too long'),
];

const adminCreateUserValidation = [
  ...registerValidation,
  body('role')
    .isIn(['analyst', 'manager', 'admin'])
    .withMessage('Role must be analyst, manager, or admin'),
  body('managerId')
    .optional()
    .isUUID()
    .withMessage('Manager ID must be a valid UUID'),
  body('groupName')
    .optional()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Group name too long')
];

const loginValidation = [
  body('identifier')
    .trim()
    .notEmpty()
    .withMessage('Username or email is required'),
  body('password')
    .notEmpty()
    .withMessage('Password is required')
];

// Helper function to handle validation errors
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      error: 'Validation failed',
      details: errors.array()
    });
  }
  next();
};


/* ============================================================================
// PUBLIC AUTHENTICATION ROUTES
============================================================================ */

// POST /api/auth/register - Self-registration (analyst only)
router.post('/register', registerValidation, handleValidationErrors, async (req, res) => {
  try {
    const { username, email, password, firstName, lastName } = req.body;

    // Check if user already exists
    const existingUser = await User.findOne({
      where: {
        [require('sequelize').Op.or]: [
          { email },
          { username }
        ]
      }
    });

    if (existingUser) {
      return res.status(400).json({
        error: existingUser.email === email ? 'Email already registered' : 'Username already taken'
      });
    }

    // Self-registration always creates analyst role
    const user = await User.create({
      username,
      email,
      password,
      firstName,
      lastName,
      role: 'analyst' // Force role to analyst
    });

    // Generate tokens for immediate login
    const tokens = generateTokens(user.id);
    user.refreshToken = tokens.refreshToken;
    await user.save();

    res.status(201).json({
      message: 'User registered successfully',
      user: user.toJSON(),
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken
    });

  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ error: 'Registration failed' });
  }
});

// POST /api/auth/login
router.post('/login', loginValidation, handleValidationErrors, async (req, res) => {
  try {
    const { identifier, password } = req.body;

    // Find user by email or username
    const user = await User.findOne({
      where: {
        [require('sequelize').Op.or]: [
          { email: identifier },
          { username: identifier }
        ],
        isActive: true
      }
    });

    if (!user || !(await user.validatePassword(password))) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Update last login
    user.lastLogin = new Date();
    
    // Generate new tokens
    const { accessToken, refreshToken } = generateTokens(user.id);
    user.refreshToken = refreshToken;
    await user.save();

    // Include manager info for analysts
    let managerInfo = null;
    if (user.role === 'analyst' && user.managerId) {
      const manager = await User.findByPk(user.managerId, {
        attributes: ['id', 'username', 'email', 'groupName']
      });
      managerInfo = manager;
    }

    res.json({
      message: 'Login successful',
      user: user.toJSON(),
      manager: managerInfo,
      accessToken,
      refreshToken
    });

  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Login failed' });
  }
});

// PUT /api/auth/profile - update current user's profile
router.put('/profile',
  authenticateToken,
  [
    body('username').optional().isLength({ min: 3, max: 50 }),
    body('email').optional().isEmail(),
    body('firstName').optional().isLength({ max: 50 }),
    body('lastName').optional().isLength({ max: 50 })
  ],
  handleValidationErrors,
  async (req, res) => {
    try {
      const { username, email, firstName, lastName } = req.body;

      // Prevent username/email conflicts
      if (username) {
        const existing = await User.findOne({ where: { username, id: { [require('sequelize').Op.ne]: req.user.id } } });
        if (existing) return res.status(400).json({ error: 'Username already taken' });
      }

      if (email) {
        const existing = await User.findOne({ where: { email, id: { [require('sequelize').Op.ne]: req.user.id } } });
        if (existing) return res.status(400).json({ error: 'Email already registered' });
      }

      await req.user.update({ username, email, firstName, lastName });

      res.json({ message: 'Profile updated successfully', user: req.user.toJSON() });
    } catch (error) {
      console.error('Profile update error:', error);
      res.status(500).json({ error: 'Failed to update profile' });
    }
  }
);

// POST /api/auth/refresh
router.post('/refresh', async (req, res) => {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      return res.status(401).json({ error: 'Refresh token required' });
    }

    const decoded = verifyRefreshToken(refreshToken);
    const user = await User.findByPk(decoded.userId);

    if (!user || user.refreshToken !== refreshToken || !user.isActive) {
      return res.status(401).json({ error: 'Invalid refresh token' });
    }

    const tokens = generateTokens(user.id);
    user.refreshToken = tokens.refreshToken;
    await user.save();

    res.json({
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken
    });

  } catch (error) {
    console.error('Token refresh error:', error);
    res.status(401).json({ error: 'Invalid refresh token' });
  }
});

// POST /api/auth/logout
router.post('/logout', authenticateToken, async (req, res) => {
  try {
    req.user.refreshToken = null;
    await req.user.save();
    res.json({ message: 'Logged out successfully' });
  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({ error: 'Logout failed' });
  }
});

/* ============================================================================
// ADMIN USER MANAGEMENT ROUTES
============================================================================ */

// GET /api/auth/users - List all users (admin only)
router.get('/users', 
  authenticateToken, 
  requireRole(['admin']),
  [
    query('page').optional().isInt({ min: 1 }),
    query('limit').optional().isInt({ min: 1, max: 100 }),
    query('role').optional().isIn(['analyst', 'manager', 'admin']),
    query('search').optional().trim().isLength({ max: 100 }),
    query('isActive').optional().isBoolean()
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ error: 'Validation failed', details: errors.array() });
      }

      const { page = 1, limit = 20, role, search, isActive } = req.query;
      const offset = (page - 1) * limit;

      let whereClause = {};
      if (role) whereClause.role = role;
      if (isActive !== undefined) whereClause.isActive = isActive === 'true';
      if (search) {
        whereClause[require('sequelize').Op.or] = [
          { username: { [require('sequelize').Op.iLike]: `%${search}%` } },
          { email: { [require('sequelize').Op.iLike]: `%${search}%` } },
          { groupName: { [require('sequelize').Op.iLike]: `%${search}%` } }
        ];
      }

      const { count, rows } = await User.findAndCountAll({
        where: whereClause,
        include: [
          {
            model: User,
            as: 'manager',
            attributes: ['id', 'username', 'email']
          },
          {
            model: User,
            as: 'analysts',
            attributes: ['id', 'username', 'email']
          }
        ],
        order: [['createdAt', 'DESC']],
        limit: parseInt(limit),
        offset
      });

      res.json({
        users: rows.map(user => user.toJSON()),
        pagination: {
          total: count,
          page: parseInt(page),
          limit: parseInt(limit),
          totalPages: Math.ceil(count / limit)
        }
      });

    } catch (error) {
      console.error('Users list error:', error);
      res.status(500).json({ error: 'Failed to fetch users' });
    }
  }
);

// POST /api/auth/admin/create-user - Admin creates users with roles
router.post('/admin/create-user', 
  authenticateToken,
  requireRole(['admin']),
  adminCreateUserValidation,
  handleValidationErrors,
  async (req, res) => {
    try {
      const { username, email, password, firstName, lastName, role, managerId, groupName } = req.body;

      // Check if user already exists
      const existingUser = await User.findOne({
        where: {
          [require('sequelize').Op.or]: [
            { email },
            { username }
          ]
        }
      });

      if (existingUser) {
        return res.status(400).json({
          error: existingUser.email === email ? 'Email already registered' : 'Username already taken'
        });
      }

      // Validate manager assignment if provided
      if (managerId) {
        const manager = await User.findOne({
          where: { id: managerId, role: 'manager', isActive: true }
        });
        if (!manager) {
          return res.status(400).json({ error: 'Invalid manager ID - manager not found or inactive' });
        }
      }

      const user = await User.create({
        username,
        email,
        password,
        firstName,
        lastName,
        role,
        managerId,
        groupName
      });

      res.status(201).json({
        message: 'User created successfully',
        user: user.toJSON()
      });

    } catch (error) {
      console.error('User creation error:', error);
      res.status(500).json({ error: 'User creation failed' });
    }
  }
);

// PUT /api/auth/users/:userId - Update user (admin only)
router.put('/users/:userId',
  authenticateToken,
  requireRole(['admin']),
  [
    body('role').optional().isIn(['analyst', 'manager', 'admin']),
    body('managerId').optional().custom((value) => {
      // Allow null/undefined or valid UUID
      if (value === null || value === undefined || value === '') return true;
      return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
    }).withMessage('Manager ID must be a valid UUID or null'),
    body('groupName').optional().trim().isLength({ max: 100 }),
    body('isActive').optional().isBoolean()
  ],
  handleValidationErrors,
  async (req, res) => {
    try {
      const { userId } = req.params;
      const { role, managerId, groupName, isActive, firstName, lastName } = req.body;

      const user = await User.findByPk(userId);
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }

      // Prevent admin from deactivating themselves
      if (user.id === req.user.id && isActive === false) {
        return res.status(400).json({ error: 'Cannot deactivate your own account' });
      }

      // Validate manager assignment
      if (managerId) {
        const manager = await User.findOne({
          where: { id: managerId, role: 'manager', isActive: true }
        });
        if (!manager) {
          return res.status(400).json({ error: 'Invalid manager ID - manager not found or inactive' });
        }
      }

      // Build update object
      const updateData = {};
      if (role !== undefined) updateData.role = role;
      if (managerId !== undefined) updateData.managerId = managerId || null; // Handle empty string as null
      if (groupName !== undefined) updateData.groupName = groupName;
      if (isActive !== undefined) updateData.isActive = isActive;
      if (firstName !== undefined) updateData.firstName = firstName;
      if (lastName !== undefined) updateData.lastName = lastName;


      // Update user
      await user.update(updateData);

      res.json({
        message: 'User updated successfully',
        user: user.toJSON()
      });

    } catch (error) {
      console.error('User update error:', error);
      res.status(500).json({ error: 'Failed to update user' });
    }
  }
);

// DELETE /api/auth/users/:userId - Deactivate user (admin only)
router.delete('/users/:userId',
  authenticateToken,
  requireRole(['admin']),
  async (req, res) => {
    try {
      const { userId } = req.params;
      
      if (userId === req.user.id) {
        return res.status(400).json({ error: 'Cannot delete your own account' });
      }

      const user = await User.findByPk(userId);
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }

      // Soft delete by deactivating
      await user.update({
        isActive: false,
        refreshToken: null // Log out user
      });

      res.json({ message: 'User deactivated successfully' });

    } catch (error) {
      console.error('User deletion error:', error);
      res.status(500).json({ error: 'Failed to deactivate user' });
    }
  }
);

// GET /api/auth/managers - Get all active managers (for assignment)
router.get('/managers',
  authenticateToken,
  requireRole(['admin']),
  async (req, res) => {
    try {
      const managers = await User.findAll({
        where: { role: 'manager', isActive: true },
        attributes: ['id', 'username', 'email', 'groupName'],
        order: [['username', 'ASC']]
      });

      res.json({ managers });

    } catch (error) {
      console.error('Managers list error:', error);
      res.status(500).json({ error: 'Failed to fetch managers' });
    }
  }
);

/* ============================================================================
// USER PROFILE ROUTES
============================================================================ */

// GET /api/auth/profile - Get current user profile
router.get('/profile', authenticateToken, async (req, res) => {
  try {
    let profile = req.user.toJSON();

    // Add manager info for analysts
    if (req.user.role === 'analyst' && req.user.managerId) {
      const manager = await User.findByPk(req.user.managerId, {
        attributes: ['id', 'username', 'email', 'groupName']
      });
      profile.manager = manager;
    }

    // Add analyst count for managers
    if (req.user.role === 'manager') {
      const analystCount = await User.count({
        where: { managerId: req.user.id, isActive: true }
      });
      profile.analystCount = analystCount;
    }

    res.json({ user: profile });

  } catch (error) {
    console.error('Profile fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch profile' });
  }
});



/* ============================================================================
// UTILITY ROUTES (for debugging/testing)
============================================================================ */

// POST /api/auth/admin/reset-password/:userId - Admin resets user password
router.post('/admin/reset-password/:userId',
  authenticateToken,
  requireRole(['admin']),
  [
    param('userId').isUUID(),
    body('newPassword').isLength({ min: 8 }).matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&.#])[A-Za-z\d@$!%*?&.#]+$/)
  ],
  handleValidationErrors,
  async (req, res) => {
    try {
      const { userId } = req.params;
      const { newPassword } = req.body;

      const user = await User.findByPk(userId);
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }

      await user.update({
        password: newPassword,
        refreshToken: null // Force re-login
      });

      res.json({ message: 'Password reset successfully' });

    } catch (error) {
      console.error('Admin password reset error:', error);
      res.status(500).json({ error: 'Failed to reset password' });
    }
  }
);

// GET /api/auth/admin/stats - System statistics  
router.get('/admin/stats',
  authenticateToken,
  requireRole(['admin']),
  async (req, res) => {
    try {
      const [
        totalUsers,
        activeUsers,
        totalCases,
        activeCases,
        totalUploads,
        completedAnalyses,
        totalReports,
        deepfakeDetections
      ] = await Promise.all([
        User.count(),
        User.count({ where: { isActive: true } }),
        Case.count(),
        Case.count({ where: { status: 'active' } }),
        Upload.count(),
        Upload.count({ where: { status: 'completed' } }),
        Report.count(),
        Upload.count({ where: { isDeepfake: true, status: 'completed' } })
      ]);

      res.json({
        users: { total: totalUsers, active: activeUsers, inactive: totalUsers - activeUsers },
        cases: { total: totalCases, active: activeCases, closed: totalCases - activeCases },
        uploads: { total: totalUploads, completed: completedAnalyses, pending: totalUploads - completedAnalyses },
        reports: { total: totalReports },
        detections: { deepfakes: deepfakeDetections, authentic: completedAnalyses - deepfakeDetections }
      });
    } catch (error) {
      console.error('Admin stats error:', error);
      res.status(500).json({ error: 'Failed to fetch statistics' });
    }
  }
);

module.exports = router;