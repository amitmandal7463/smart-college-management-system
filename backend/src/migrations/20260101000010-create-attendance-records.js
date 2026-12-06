'use strict'

const { DataTypes } = require('sequelize')

module.exports = {
  async up(queryInterface) {
    await queryInterface.createTable('attendance_records', {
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
      attendance_date: { type: DataTypes.DATEONLY, allowNull: false },
      status: { type: DataTypes.ENUM('Present', 'Absent'), allowNull: false },
      marked_by: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      created_at: { type: DataTypes.DATE, allowNull: false },
      updated_at: { type: DataTypes.DATE, allowNull: false },
    })
    await queryInterface.addConstraint('attendance_records', {
      fields: ['student_id', 'subject_id', 'attendance_date'],
      type: 'unique',
      name: 'uq_attendance_student_subject_date',
    })
  },
  async down(queryInterface) {
    await queryInterface.dropTable('attendance_records')
  },
}
