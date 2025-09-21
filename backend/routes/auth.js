const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { body, query, param, validationResult } = require('express-validator');
const { User, Case, Upload, Report } = require('../models');
const { generateTokens, verifyRefreshToken } = require('../utils/jwt');
const { authenticateToken, requireRole } = require('../middleware/auth');
const { sendEmail, sendPasswordResetEmail } = require('../utils/email');

const router = express.Router();

// ============================================================================
// VALIDATION MIDDLEWARE
// ============================================================================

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
    .withMessage('Password must be at least 8 characters with uppercase, lowercase, number, and special character')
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

// ============================================================================
// PUBLIC AUTHENTICATION ROUTES
// ============================================================================

// POST /api/auth/register - Self-registration (analyst only)
router.post('/register', registerValidation, handleValidationErrors, async (req, res) => {
  try {
    const { username, email, password } = req.body;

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
      role: 'analyst' // Force role to analyst
    });

    // Generate tokens for immediate login
    const tokens = generateTokens(user.id);
    user.refreshToken = tokens.refreshToken;
    await user.save();

    // Send welcome email (non-blocking)
    try {
      await sendEmail({
        to: email,
        subject: 'Welcome to Deepfake Detection System',
        text: `Welcome ${username}! Your analyst account has been created successfully.`,
        html: `<h2>Welcome ${username}!</h2><p>Your analyst account has been created successfully.</p>`
      });
    } catch (emailError) {
      console.error('Welcome email failed:', emailError);
      // Don't fail registration if email fails
    }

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

// ============================================================================
// PASSWORD RESET ROUTES
// ============================================================================

// POST /api/auth/forgot-password
router.post('/forgot-password', [
  body('email').isEmail().normalizeEmail().withMessage('Valid email required')
], handleValidationErrors, async (req, res) => {
  try {
    const { email } = req.body;
    const user = await User.findOne({ where: { email, isActive: true } });

    // Always return success to prevent email enumeration
    if (!user) {
      return res.json({ message: 'If the email exists, a reset link has been sent' });
    }

    const resetToken = crypto.randomBytes(32).toString('hex');
    const resetExpires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    user.resetPasswordToken = resetToken;
    user.resetPasswordExpires = resetExpires;
    await user.save();

    try {
      await sendPasswordResetEmail(email, resetToken, user.username);
    } catch (emailError) {
      console.error('Password reset email failed:', emailError);
      // Reset the token if email fails
      user.resetPasswordToken = null;
      user.resetPasswordExpires = null;
      await user.save();
      return res.status(500).json({ error: 'Failed to send reset email' });
    }

    res.json({ message: 'If the email exists, a reset link has been sent' });
  } catch (error) {
    console.error('Password reset request error:', error);
    res.status(500).json({ error: 'Password reset request failed' });
  }
});

// POST /api/auth/reset-password
router.post('/reset-password', [
  body('token').notEmpty().withMessage('Reset token required'),
  body('password').isLength({ min: 8 }).matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])/)
    .withMessage('Password must be at least 8 characters with uppercase, lowercase, number, and special character')
], handleValidationErrors, async (req, res) => {
  try {
    const { token, password } = req.body;

    const user = await User.findOne({
      where: {
        resetPasswordToken: token,
        resetPasswordExpires: { [require('sequelize').Op.gt]: new Date() }
      }
    });

    if (!user) {
      return res.status(400).json({ error: 'Invalid or expired reset token' });
    }

    // Update password and clear reset tokens
    user.password = password; // Will be hashed by beforeUpdate hook
    user.resetPasswordToken = null;
    user.resetPasswordExpires = null;
    user.refreshToken = null; // Force re-login
    await user.save();

    res.json({ message: 'Password reset successful' });
  } catch (error) {
    console.error('Password reset error:', error);
    res.status(500).json({ error: 'Password reset failed' });
  }
});

// ============================================================================
// ADMIN USER MANAGEMENT ROUTES
// ============================================================================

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
      const { username, email, password, role, managerId, groupName } = req.body;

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

      // Create new user with admin-specified role
      const user = await User.create({
        username,
        email,
        password,
        role,
        managerId,
        groupName
      });

      // Send welcome email (non-blocking)
      try {
        await sendEmail({
          to: email,
          subject: 'Deepfake Detection System - Account Created',
          text: `Welcome ${username}! Your account has been created by an administrator. Role: ${role}. Please log in with your credentials.`,
          html: `
            <h2>Account Created</h2>
            <p>Hello ${username},</p>
            <p>Your account has been created by an administrator.</p>
            <p><strong>Role:</strong> ${role}</p>
            <p><strong>Username:</strong> ${username}</p>
            <p>Please log in using your credentials.</p>
          `
        });
      } catch (emailError) {
        console.error('Welcome email failed:', emailError);
      }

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
      const { role, managerId, groupName, isActive } = req.body;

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

// ============================================================================
// USER PROFILE ROUTES
// ============================================================================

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

// ============================================================================
// UTILITY ROUTES (for debugging/testing)
// ============================================================================

// POST /api/auth/test-email - Test email functionality (admin only)
router.post('/test-email', 
  authenticateToken, 
  requireRole(['admin']), 
  [
    body('email').optional().isEmail().withMessage('Valid email required')
  ],
  async (req, res) => {
    try {
      const testEmail = req.body.email || process.env.EMAIL_USER;
      
      await sendEmail({
        to: testEmail,
        subject: 'Test Email - Deepfake Detection System',
        text: 'This is a test email from the Deepfake Detection System.',
        html: '<h1>Test Email</h1><p>This is a test email from the Deepfake Detection System.</p>'
      });
      
      res.json({ message: 'Test email sent successfully', recipient: testEmail });
    } catch (error) {
      console.error('Test email failed:', error);
      res.status(500).json({ 
        error: 'Test email failed',
        details: error.message 
      });
    }
  }
);

// POST /api/auth/admin/reset-password/:userId - Admin resets user password
router.post('/admin/reset-password/:userId',
  authenticateToken,
  requireRole(['admin']),
  [
    param('userId').isUUID(),
    body('newPassword').isLength({ min: 8 }).matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])/)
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