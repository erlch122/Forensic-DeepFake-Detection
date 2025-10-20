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
      allowNull: true,
      comment: 'Legacy general analysis results'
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
      type: DataTypes.INTEGER,
      allowNull: true,
      comment: 'Processing time in milliseconds'
    },
    // Nonescape Analysis Results
    nonescapeAnalysis: {
      type: DataTypes.JSONB,
      allowNull: true,
      comment: 'Nonescape AI detection results',
      // Structure: {
      //   is_synthetic: boolean,
      //   confidence: float,
      //   analyzed_at: timestamp
      // }
    },
    // TruFor Analysis Results
    truforAnalysis: {
      type: DataTypes.JSONB,
      allowNull: true,
      comment: 'TruFor forgery detection results',
      // Structure: {
      //   score: float,
      //   is_forged: boolean,
      //   confidence: float,
      //   heatmap_path: string,
      //   confidence_path: string,
      //   image_size: array,
      //   analyzed_at: timestamp
      // }
    },
    metadataAnalysis: {
      type: DataTypes.JSONB,
      allowNull: true,
      comment: 'Image metadata analysis results',
      // Structure: {
      //   issues: array,
      //   issue_count: integer,
      //   risk_score: float (0-1),
      //   suspicion_score: integer (0-100),
      //   has_suspicious_metadata: boolean,
      //   exif_data: object,
      //   file_info: { size_bytes, sha256, extension, actual_type },
      //   analyzed_at: timestamp
      // }
      },
      metadata: {
      type: DataTypes.JSONB,
      allowNull: true,
      comment: 'Arbitrary per-upload metadata (e.g., clipTagging, clip comparison caches)'
    }
  }, {
    tableName: 'Uploads',
    timestamps: true,
    indexes: [
      {
        fields: ['userId']
      },
      {
        fields: ['caseId']
      },
      {
        fields: ['humanCaseId']
      },
      {
        fields: ['status']
      },
      {
        fields: ['createdAt']
      }
    ]
  });

  Upload.associate = (models) => {
    Upload.belongsTo(models.User, {
      foreignKey: 'userId',
      as: 'user'
    });
    
    Upload.belongsTo(models.Case, {
      foreignKey: 'caseId',
      as: 'case'
    });
  };

  return Upload;
};