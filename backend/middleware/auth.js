const jwt = require('jsonwebtoken');
const { User } = require('../models');

const authenticateToken = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

    if (!token) {
      return res.status(401).json({ error: 'Access token required' });
    }

    // Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    // Get user from database (to ensure user still exists and is active)
    const user = await User.findByPk(decoded.userId);
    
    if (!user) {
      return res.status(401).json({ error: 'Invalid token - user not found' });
    }

    if (!user.isActive) {
      return res.status(401).json({ error: 'Account deactivated' });
    }

    // Attach user to request
    req.user = user;
    next();

  } catch (error) {
    console.error('Token verification error:', error);
    
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({ error: 'Invalid token' });
    }
    
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Token expired' });
    }
    
    return res.status(401).json({ error: 'Token verification failed' });
  }
};

const requireRole = (roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ 
        error: 'Insufficient permissions',
        required: roles,
        current: req.user.role
      });
    }

    next();
  };
};

// Middleware for manager access to analyst data
const requireManagerAccess = async (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  // Admins can access everything
  if (req.user.role === 'admin') {
    return next();
  }

  // Users can access their own data
  const targetUserId = req.params.userId || req.body.userId || req.query.userId;
  if (targetUserId === req.user.id) {
    return next();
  }

  // Managers can access their analysts' data
  if (req.user.role === 'manager' && targetUserId) {
    const analyst = await User.findOne({
      where: {
        id: targetUserId,
        managerId: req.user.id,
        role: 'analyst'
      }
    });

    if (!analyst) {
      return res.status(403).json({ error: 'Access denied to this user data' });
    }
  }

  next();
};

module.exports = {
  authenticateToken,
  requireRole,
  requireManagerAccess
};