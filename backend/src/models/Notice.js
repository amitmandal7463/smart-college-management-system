const { DataTypes } = require('sequelize')

module.exports = (sequelize) =>
  sequelize.define(
    'Notice',
    {
      id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
      title: { type: DataTypes.STRING(200), allowNull: false },
      description: { type: DataTypes.TEXT, allowNull: false },
      category: { type: DataTypes.STRING(80), allowNull: false },
      priority: {
        type: DataTypes.ENUM('Normal', 'Important', 'Urgent'),
        allowNull: false,
        defaultValue: 'Normal',
      },
      departmentId: { type: DataTypes.INTEGER, allowNull: true },
      attachmentUrl: { type: DataTypes.STRING(500), allowNull: true },
      publishDate: { type: DataTypes.DATE, allowNull: false },
      expiryDate: { type: DataTypes.DATE, allowNull: true },
      isArchived: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      createdBy: { type: DataTypes.INTEGER, allowNull: false },
    },
    { tableName: 'notices', underscored: true },
  )
