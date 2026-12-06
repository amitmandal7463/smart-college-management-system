const { DataTypes } = require('sequelize')

module.exports = (sequelize) =>
  sequelize.define(
    'Subject',
    {
      id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
      name: { type: DataTypes.STRING(150), allowNull: false },
      code: { type: DataTypes.STRING(30), allowNull: false, unique: true },
      departmentId: { type: DataTypes.INTEGER, allowNull: false },
      facultyId: { type: DataTypes.INTEGER, allowNull: false },
    },
    {
      tableName: 'subjects',
      underscored: true,
      indexes: [{ unique: true, fields: ['department_id', 'name'] }],
    },
  )
