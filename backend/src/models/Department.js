const { DataTypes } = require('sequelize')

module.exports = (sequelize) =>
  sequelize.define(
    'Department',
    {
      id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
      name: { type: DataTypes.STRING(120), allowNull: false, unique: true },
      code: { type: DataTypes.STRING(20), allowNull: false, unique: true },
    },
    { tableName: 'departments', underscored: true },
  )
