const { DataTypes } = require('sequelize')

module.exports = (sequelize) =>
  sequelize.define(
    'Holiday',
    {
      id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
      title: { type: DataTypes.STRING(200), allowNull: false },
      holidayDate: { type: DataTypes.DATEONLY, allowNull: false, unique: true },
      description: { type: DataTypes.TEXT, allowNull: true },
      departmentId: { type: DataTypes.INTEGER, allowNull: true },
      reminderSent: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      createdBy: { type: DataTypes.INTEGER, allowNull: false },
    },
    { tableName: 'holidays', underscored: true },
  )
