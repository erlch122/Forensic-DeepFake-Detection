module.exports = (sequelize, DataTypes) => {
  const Report = sequelize.define('Report', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true
    },
    uploadId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: 'Uploads',
        key: 'id'
      }
    },
    caseId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: 'Cases',
        key: 'id'
      }
    },
    userId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: 'Users',
        key: 'id'
      },
      comment: 'User who generated the report'
    },
    title: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: {
        len: [1, 200]
      }
    },
    filePath: {
      type: DataTypes.STRING,
      allowNull: false,
      comment: 'Path to the generated PDF report'
    },
    fileSize: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    reportType: {
      type: DataTypes.ENUM('full', 'summary', 'technical'),
      defaultValue: 'full'
    },
    metadata: {
      type: DataTypes.JSONB,
      allowNull: true,
      comment: 'Additional report metadata, comments, generation options'
    },
    isShared: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
      comment: 'Whether this report is shared with manager'
    }
  });

  return Report;
};