const { DataTypes } = require('sequelize')

module.exports = (sequelize) =>
  sequelize.define(
    'ExamSeating',
    {
      id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
      examName: { type: DataTypes.STRING(200), allowNull: false },
      examDate: { type: DataTypes.DATEONLY, allowNull: false },
      shift: { type: DataTypes.STRING(40), allowNull: false },
      building: { type: DataTypes.STRING(120), allowNull: false },
      roomNo: { type: DataTypes.STRING(40), allowNull: false },
      subjectId: { type: DataTypes.INTEGER, allowNull: true },
      rollStart: { type: DataTypes.STRING(30), allowNull: true },
      rollEnd: { type: DataTypes.STRING(30), allowNull: true },
      singleRollNo: { type: DataTypes.STRING(30), allowNull: true },
      seatNumber: { type: DataTypes.STRING(30), allowNull: true },
      sourceType: { type: DataTypes.ENUM('range', 'csv', 'single'), allowNull: false },
      createdBy: { type: DataTypes.INTEGER, allowNull: false },
    },
    {
      tableName: 'exam_seatings',
      underscored: true,
      indexes: [
        { unique: true, fields: ['exam_date', 'shift', 'single_roll_no'] },
        { unique: true, fields: ['exam_date', 'shift', 'building', 'room_no', 'seat_number'] },
      ],
    },
  )
