'use strict'

const { DataTypes } = require('sequelize')

module.exports = {
  async up(queryInterface) {
    await queryInterface.createTable('midterm_exam_sheets', {
      id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
      exam_term: { type: DataTypes.STRING(60), allowNull: false },
      exam_date: { type: DataTypes.DATEONLY, allowNull: false },
      student_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      subject_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: 'subjects', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      exam_status: { type: DataTypes.ENUM('Present', 'Absent'), allowNull: false },
      overall_attendance_pct: { type: DataTypes.DECIMAL(5, 2), allowNull: false },
      uploaded_by: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      created_at: { type: DataTypes.DATE, allowNull: false },
      updated_at: { type: DataTypes.DATE, allowNull: false },
    })
    await queryInterface.addConstraint('midterm_exam_sheets', {
      fields: ['exam_term', 'student_id', 'subject_id'],
      type: 'unique',
      name: 'uq_exam_sheets_term_student_subject',
    })
  },
  async down(queryInterface) {
    await queryInterface.dropTable('midterm_exam_sheets')
  },
}
