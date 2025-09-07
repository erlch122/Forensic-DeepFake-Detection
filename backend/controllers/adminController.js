const { User, Upload, Report } = require('../models');
const { Op } = require('sequelize');

class AdminController {
  async getAllUsers(req, res) {
    try {
      const { page = 1, limit = 10, search = '' } = req.query;
      const offset = (page - 1) * limit;

      const whereClause = search ? {
        [Op.or]: [
          { username: { [Op.iLike]: `%${search}%` } },
          { email: { [Op.iLike]: `%${search}%` } }
        ]
      } : {};

      const { count, rows } = await User.findAndCountAll({
        where: whereClause,
        limit: parseInt(limit),
        offset: parseInt(offset),
        order: [['createdAt', 'DESC']],
        include: [
          {
            model: Upload,
            as: 'uploads',
            attributes: ['id', 'status', 'createdAt']
          }
        ]
      });

      res.json({
        users: rows,
        pagination: {
          total: count,
          page: parseInt(page),
          limit: parseInt(limit),
          totalPages: Math.ceil(count / limit)
        }
      });
    } catch (error) {
      console.error('Get users error:', error);
      res.status(500).json({ error: 'Failed to fetch users' });
    }
  }

  async getUserUploadHistory(req, res) {
    try {
      const { userId } = req.params;
      const { page = 1, limit = 10 } = req.query;
      const offset = (page - 1) * limit;

      const user = await User.findByPk(userId);
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }

      const { count, rows } = await Upload.findAndCountAll({
        where: { userId },
        limit: parseInt(limit),
        offset: parseInt(offset),
        order: [['createdAt', 'DESC']],
        include: [
          {
            model: Report,
            as: 'reports',
            attributes: ['id', 'reportType', 'status', 'createdAt']
          }
        ]
      });

      res.json({
        user: user.toJSON(),
        uploads: rows,
        pagination: {
          total: count,
          page: parseInt(page),
          limit: parseInt(limit),
          totalPages: Math.ceil(count / limit)
        }
      });
    } catch (error) {
      console.error('Get user upload history error:', error);
      res.status(500).json({ error: 'Failed to fetch upload history' });
    }
  }

  async getSystemStats(req, res) {
    try {
      const totalUsers = await User.count();
      const totalUploads = await Upload.count();
      const totalReports = await Report.count();
      
      const recentUploads = await Upload.count({
        where: {
          createdAt: {
            [Op.gte]: new Date(Date.now() - 24 * 60 * 60 * 1000) // Last 24 hours
          }
        }
      });

      const uploadsByStatus = await Upload.findAll({
        attributes: [
          'status',
          [require('sequelize').fn('COUNT', '*'), 'count']
        ],
        group: ['status']
      });

      res.json({
        stats: {
          totalUsers,
          totalUploads,
          totalReports,
          recentUploads
        },
        uploadsByStatus: uploadsByStatus.map(item => ({
          status: item.status,
          count: parseInt(item.dataValues.count)
        }))
      });
    } catch (error) {
      console.error('Get system stats error:', error);
      res.status(500).json({ error: 'Failed to fetch system stats' });
    }
  }

  async updateUserRole(req, res) {
    try {
      const { userId } = req.params;
      const { role } = req.body;

      if (!['analyst', 'admin'].includes(role)) {
        return res.status(400).json({ error: 'Invalid role' });
      }

      const user = await User.findByPk(userId);
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }

      user.role = role;
      await user.save();

      res.json({
        message: `User role updated to ${role}`,
        user: user.toJSON()
      });
    } catch (error) {
      console.error('Update user role error:', error);
      res.status(500).json({ error: 'Failed to update user role' });
    }
  }
}

module.exports = new AdminController();