module.exports = (sequelize, DataTypes) => {
  const Case = sequelize.define('Case', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true
    },
    caseId: {
      type: DataTypes.STRING,
      allowNull: false,
      comment: 'Human-readable case identifier'
    },
    title: {
      type: DataTypes.STRING,
      allowNull: false
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    createdBy: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: 'Users',
        key: 'id'
      }
    },
    status: {
      type: DataTypes.ENUM('active', 'closed', 'archived'),
      defaultValue: 'active'
    },
    priority: {
      type: DataTypes.ENUM('low', 'medium', 'high', 'urgent'),
      defaultValue: 'medium'
    },
    metadata: {
      type: DataTypes.JSONB,
      allowNull: true
    }
  }, {
    tableName: 'Cases',
    indexes: [
        {
            unique: true,
            fields: ['caseId']
        }
    ]
});

  Case.associate = models => {
    Case.hasMany(models.Upload, { foreignKey: 'caseId', sourceKey: 'id' });
  };

  return Case;
};
