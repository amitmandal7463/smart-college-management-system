const { DataTypes } = require('sequelize')

module.exports = (sequelize) =>
  sequelize.define(
    'AttendanceRecord',
    {
      id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
      studentId: { type: DataTypes.INTEGER, allowNull: false },
      subjectId: { type: DataTypes.INTEGER, allowNull: false },
      attendanceDate: { type: DataTypes.DATEONLY, allowNull: false },
      status: { type: DataTypes.ENUM('Present', 'Absent'), allowNull: false },
      markedBy: { type: DataTypes.INTEGER, allowNull: false },
    },
    {
      tableName: 'attendance_records',
      underscored: true,
      indexes: [{ unique: true, fields: ['student_id', 'subject_id', 'attendance_date'] }],
    },
  )
