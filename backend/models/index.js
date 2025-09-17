const { Sequelize, DataTypes } = require('sequelize');
require('dotenv').config();

// Use TEST_DATABASE_URL for tests, DATABASE_URL for development
const databaseUrl = process.env.NODE_ENV === 'test' 
  ? process.env.TEST_DATABASE_URL 
  : process.env.DATABASE_URL;

const sequelize = new Sequelize(databaseUrl, {
  dialect: 'postgres',
  logging: process.env.NODE_ENV === 'development' ? console.log : false,
  pool: {
    max: 10,
    min: 0,
    acquire: 30000,
    idle: 10000
  }
});

// Import models
const User = require('./User')(sequelize, DataTypes);
const Case = require('./Case')(sequelize, DataTypes);
const Upload = require('./Upload')(sequelize, DataTypes);
const Report = require('./Report')(sequelize, DataTypes);

// Define associations
// User self-associations
User.hasMany(User, { 
  foreignKey: 'managerId', 
  as: 'managedAnalysts',  
  scope: { role: 'analyst' }
});
User.belongsTo(User, { 
  foreignKey: 'managerId', 
  as: 'supervisor'       
});

// Case associations
User.hasMany(Case, { foreignKey: 'createdBy', as: 'createdCases' });
Case.belongsTo(User, { foreignKey: 'createdBy', as: 'creator' });

// Upload associations
User.hasMany(Upload, { foreignKey: 'userId', as: 'userUploads' });
Upload.belongsTo(User, { foreignKey: 'userId', as: 'uploader' });

Case.hasMany(Upload, { foreignKey: 'caseId', as: 'caseUploads' });
Upload.belongsTo(Case, { foreignKey: 'caseId', as: 'relatedCase' });

// Report associations
User.hasMany(Report, { foreignKey: 'userId', as: 'userReports' });
Report.belongsTo(User, { foreignKey: 'userId', as: 'reporter' });

Case.hasMany(Report, { foreignKey: 'caseId', as: 'caseReports' });
Report.belongsTo(Case, { foreignKey: 'caseId', as: 'relatedCaseReports' });

Upload.hasMany(Report, { foreignKey: 'uploadId', as: 'uploadReports' });
Report.belongsTo(Upload, { foreignKey: 'uploadId', as: 'relatedUpload' });


module.exports = {
  sequelize,
  User,
  Case,
  Upload,
  Report
};