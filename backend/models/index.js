const { Sequelize } = require('sequelize');
const config = require('../config/database');

const env = process.env.NODE_ENV || 'development';
const dbConfig = config[env];

const sequelize = new Sequelize(dbConfig.url, dbConfig);

// Import models
const User = require('./User')(sequelize, Sequelize.DataTypes);
const Upload = require('./Upload')(sequelize, Sequelize.DataTypes);
const Report = require('./Report')(sequelize, Sequelize.DataTypes);

// Define associations
User.hasMany(Upload, { foreignKey: 'userId', as: 'uploads' });
Upload.belongsTo(User, { foreignKey: 'userId', as: 'user' });

Upload.hasMany(Report, { foreignKey: 'uploadId', as: 'reports' });
Report.belongsTo(Upload, { foreignKey: 'uploadId', as: 'upload' });

User.hasMany(Report, { foreignKey: 'userId', as: 'reports' });
Report.belongsTo(User, { foreignKey: 'userId', as: 'user' });

module.exports = {
  sequelize,
  User,
  Upload,
  Report
};