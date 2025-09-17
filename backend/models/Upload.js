module.exports = (sequelize, DataTypes) => {
  const Upload = sequelize.define('Upload', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true
    },
    userId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: 'Users',
        key: 'id'
      }
    },
    filename: {
      type: DataTypes.STRING,
      allowNull: false
    },
    originalName: {
      type: DataTypes.STRING,
      allowNull: false
    },
    filePath: {
      type: DataTypes.STRING,
      allowNull: false
    },
    fileSize: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    mimeType: {
      type: DataTypes.STRING,
      allowNull: false
    },
    caseId: {
      type: DataTypes.UUID, 
      allowNull: false,
      references: {
        model: 'Cases',
        key: 'id'
      }
    },
    humanCaseId: {
      type: DataTypes.STRING,
      allowNull: false,
      comment: 'Human-readable case ID for easy reference'
    },
    uploadOrder: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 1,
      comment: 'Order of upload within a case'
    },
    status: {
      type: DataTypes.ENUM('pending', 'processing', 'completed', 'failed'),
      defaultValue: 'pending'
    },
    analysisResult: {
      type: DataTypes.JSONB,
      allowNull: true
    },
    confidenceScore: {
      type: DataTypes.FLOAT,
      allowNull: true,
      validate: {
        min: 0,
        max: 1
      }
    },
    isDeepfake: {
      type: DataTypes.BOOLEAN,
      allowNull: true
    },
    processingTime: {
      type: DataTypes.INTEGER, // in milliseconds
      allowNull: true
    }
  }, {
    tableName: 'Uploads'
  });

  return Upload;
};