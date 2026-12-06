'use strict'

const { DataTypes } = require('sequelize')

module.exports = {
  async up(queryInterface) {
    await queryInterface.createTable('midterm_marks', {
      id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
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
      exam_term: { type: DataTypes.STRING(60), allowNull: false },
      marks_obtained: { type: DataTypes.DECIMAL(6, 2), allowNull: false },
      max_marks: { type: DataTypes.DECIMAL(6, 2), allowNull: false },
      updated_by: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      created_at: { type: DataTypes.DATE, allowNull: false },
      updated_at: { type: DataTypes.DATE, allowNull: false },
    })
    await queryInterface.addConstraint('midterm_marks', {
      fields: ['student_id', 'subject_id', 'exam_term'],
      type: 'unique',
      name: 'uq_midterm_marks_student_subject_term',
    })
  },
  async down(queryInterface) {
    await queryInterface.dropTable('midterm_marks')
  },
}
