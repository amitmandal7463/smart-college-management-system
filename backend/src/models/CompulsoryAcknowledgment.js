const { DataTypes } = require('sequelize')

module.exports = (sequelize) =>
  sequelize.define(
    'CompulsoryAcknowledgment',
    {
      id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
      workId: { type: DataTypes.INTEGER, allowNull: false },
      studentId: { type: DataTypes.INTEGER, allowNull: false },
      status: {
        type: DataTypes.ENUM('Pending', 'Acknowledged', 'Overdue'),
        allowNull: false,
        defaultValue: 'Pending',
      },
      acknowledgedAt: { type: DataTypes.DATE, allowNull: true },
    },
    {
      tableName: 'compulsory_acknowledgments',
      underscored: true,
      indexes: [{ unique: true, fields: ['work_id', 'student_id'] }],
    },
  )
