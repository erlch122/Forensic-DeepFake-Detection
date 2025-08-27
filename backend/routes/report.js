const express = require('express');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// GET /api/reports - Placeholder for report endpoints
router.get('/', authenticateToken, (req, res) => {
  res.json({ message: 'Report endpoints will be implemented in later phases' });
});

module.exports = router;