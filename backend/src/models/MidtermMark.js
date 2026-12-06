const { DataTypes } = require('sequelize')

module.exports = (sequelize) =>
  sequelize.define(
    'MidtermMark',
    {
      id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
      studentId: { type: DataTypes.INTEGER, allowNull: false },
      subjectId: { type: DataTypes.INTEGER, allowNull: false },
      examTerm: { type: DataTypes.STRING(60), allowNull: false },
      marksObtained: { type: DataTypes.DECIMAL(6, 2), allowNull: false },
      maxMarks: { type: DataTypes.DECIMAL(6, 2), allowNull: false },
      updatedBy: { type: DataTypes.INTEGER, allowNull: false },
    },
    {
      tableName: 'midterm_marks',
      underscored: true,
      indexes: [{ unique: true, fields: ['student_id', 'subject_id', 'exam_term'] }],
    },
  )
