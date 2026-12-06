const { DataTypes } = require('sequelize')

module.exports = (sequelize) =>
  sequelize.define(
    'MidtermExamSheet',
    {
      id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
      examTerm: { type: DataTypes.STRING(60), allowNull: false },
      examDate: { type: DataTypes.DATEONLY, allowNull: false },
      studentId: { type: DataTypes.INTEGER, allowNull: false },
      subjectId: { type: DataTypes.INTEGER, allowNull: false },
      examStatus: {
        type: DataTypes.ENUM('Present', 'Absent'),
        allowNull: false,
      },
      overallAttendancePct: { type: DataTypes.DECIMAL(5, 2), allowNull: false },
      attachmentUrl: { type: DataTypes.STRING(500), allowNull: true },
      uploadedBy: { type: DataTypes.INTEGER, allowNull: false },
    },
    {
      tableName: 'midterm_exam_sheets',
      underscored: true,
      indexes: [{ unique: true, fields: ['exam_term', 'student_id', 'subject_id'] }],
    },
  )
