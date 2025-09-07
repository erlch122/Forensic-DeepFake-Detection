const express = require('express');
const { authenticateToken, requireRole } = require('../middleware/auth');
const adminController = require('../controllers/adminController');

const router = express.Router();

// All admin routes require admin role
router.use(authenticateToken, requireRole(['admin']));

// User management
router.get('/users', adminController.getAllUsers);
router.get('/users/:userId/uploads', adminController.getUserUploadHistory);
router.put('/users/:userId/role', adminController.updateUserRole);

// System stats
router.get('/stats', adminController.getSystemStats);

module.exports = router;