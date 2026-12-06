const { DataTypes } = require('sequelize')

module.exports = (sequelize) =>
  sequelize.define(
    'CompulsoryWork',
    {
      id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
      title: { type: DataTypes.STRING(200), allowNull: false },
      description: { type: DataTypes.TEXT, allowNull: false },
      deadline: { type: DataTypes.DATE, allowNull: false },
      attachmentUrl: { type: DataTypes.STRING(500), allowNull: true },
      departmentId: { type: DataTypes.INTEGER, allowNull: true },
      createdBy: { type: DataTypes.INTEGER, allowNull: false },
    },
    { tableName: 'compulsory_works', underscored: true },
  )
