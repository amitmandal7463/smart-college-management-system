const { DataTypes } = require('sequelize')

module.exports = (sequelize) =>
  sequelize.define(
    'AbsentAppeal',
    {
      id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
      studentId: { type: DataTypes.INTEGER, allowNull: false },
      subjectId: { type: DataTypes.INTEGER, allowNull: false },
      teacherId: { type: DataTypes.INTEGER, allowNull: false },
      absentDate: { type: DataTypes.DATEONLY, allowNull: false },
      reason: { type: DataTypes.TEXT, allowNull: false },
      screenshotUrl: { type: DataTypes.STRING(500), allowNull: false },
      status: {
        type: DataTypes.ENUM('Pending', 'Approved', 'Rejected'),
        allowNull: false,
        defaultValue: 'Pending',
      },
      reviewedAt: { type: DataTypes.DATE, allowNull: true },
      reviewedBy: { type: DataTypes.INTEGER, allowNull: true },
      reviewRemarks: { type: DataTypes.TEXT, allowNull: true },
    },
    { tableName: 'absent_appeals', underscored: true },
  )
