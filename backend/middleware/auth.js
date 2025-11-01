const jwt = require('jsonwebtoken');
const { Op } = require('sequelize');
const { User } = require('../models');

// ---- helpers ---------------------------------------------------------------
const getBearer = (req) => {
  const hdr = req.headers.authorization || '';
  return hdr.startsWith('Bearer ') ? hdr.slice(7) : null;
};

// attach a lean auth object to req.auth to avoid passing a full model around
const attachAuth = (req, user) => {
  req.user = user; // keep compatibility with your code
  req.auth = {
    id: user.id,
    role: user.role,
    isActive: user.isActive,
    email: user.email,
    managerId: user.managerId
  };
};

const isAdminLike = (role) => role === 'admin' || role === 'superadmin';

// ---- core auth -------------------------------------------------------------
const authenticateToken = async (req, res, next) => {
  try {
    const token = getBearer(req);
    if (!token) return res.status(401).json({ error: 'Access token required' });

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    // your login should sign as { userId: user.id, role: user.role, ... }
    const user = await User.findByPk(decoded.userId);
    if (!user) return res.status(401).json({ error: 'Invalid token - user not found' });
    if (!user.isActive) return res.status(401).json({ error: 'Account deactivated' });

    attachAuth(req, user);
    next();
  } catch (error) {
    console.error('Token verification error:', error);
    if (error.name === 'JsonWebTokenError') return res.status(401).json({ error: 'Invalid token' });
    if (error.name === 'TokenExpiredError') return res.status(401).json({ error: 'Token expired' });
    return res.status(401).json({ error: 'Token verification failed' });
  }
};

// Accepts either an array or spread list of roles
const requireRole = (...rolesArg) => {
  const roles = Array.isArray(rolesArg[0]) ? rolesArg[0] : rolesArg;
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'Authentication required' });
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

// Managers can access their own analysts; admins/superadmins can access all
const requireManagerAccess = async (req, res, next) => {
  if (!req.user) return res.status(401).json({ error: 'Authentication required' });

  // Admin-like can access everything
  if (isAdminLike(req.user.role)) return next();

  // Users can access their own data
  const targetUserId = req.params.userId || req.params.id || req.body.userId || req.query.userId;
  if (!targetUserId) return res.status(400).json({ error: 'Target user id required' });

  if (String(targetUserId) === String(req.user.id)) return next();

  // Managers can access ONLY their analysts
  if (req.user.role === 'manager') {
    const analyst = await User.findOne({
      where: { id: targetUserId, managerId: req.user.id, role: 'analyst' }
    });
    if (!analyst) return res.status(403).json({ error: 'Access denied to this user data' });
    return next();
  }

  return res.status(403).json({ error: 'Access denied' });
};

// ---- admin-specific helpers you’ll use in user CRUD routes -----------------

// Block non-superadmins from acting on superadmin accounts
const forbidIfTargetIsSuperadmin = async (req, res, next) => {
  const targetId = req.params.userId || req.params.id;
  if (!targetId) return next(); // not all routes need it
  const target = await User.findByPk(targetId);
  if (!target) return res.status(404).json({ error: 'User not found' });

  // Only superadmin can modify a superadmin
  if (target.role === 'admin' && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Cannot modify a admin' });
  }

  req.targetUser = target; // pass along
  next();
};

// Ensure you don’t delete the last superadmin
const ensureNotLastSuperadmin = async (req, res, next) => {
  const u = req.targetUser;
  if (!u) return res.status(500).json({ error: 'Missing target user in request' });

  if (u.role === 'admin') {
    const countOthers = await User.count({
      where: { role: 'admin', id: { [Op.ne]: u.id } }
    });
    if (countOthers === 0) {
      return res.status(400).json({ error: 'Cannot delete the last admin' });
    }
  }
  next();
};

module.exports = {
  authenticateToken,
  requireRole,
  requireManagerAccess,
  forbidIfTargetIsSuperadmin,
  ensureNotLastSuperadmin
};
