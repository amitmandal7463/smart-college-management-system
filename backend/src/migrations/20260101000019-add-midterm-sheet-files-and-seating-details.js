'use strict'

const { DataTypes } = require('sequelize')

module.exports = {
  async up(queryInterface) {
    await queryInterface.addColumn('midterm_exam_sheets', 'attachment_url', {
      type: DataTypes.STRING(500),
      allowNull: true,
    })
    await queryInterface.addColumn('exam_seatings', 'subject_id', {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: { model: 'subjects', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'SET NULL',
    })
    await queryInterface.addColumn('exam_seatings', 'seat_number', {
      type: DataTypes.STRING(30),
      allowNull: true,
    })
    await queryInterface.changeColumn('exam_seatings', 'source_type', {
      type: DataTypes.ENUM('range', 'csv', 'single'),
      allowNull: false,
    })
    await queryInterface.addConstraint('exam_seatings', {
      fields: ['exam_date', 'shift', 'single_roll_no'],
      type: 'unique',
      name: 'uq_exam_seating_student_slot',
    })
    await queryInterface.addConstraint('exam_seatings', {
      fields: ['exam_date', 'shift', 'building', 'room_no', 'seat_number'],
      type: 'unique',
      name: 'uq_exam_seating_room_slot',
    })
  },

  async down(queryInterface) {
    await queryInterface.removeConstraint('exam_seatings', 'uq_exam_seating_room_slot')
    await queryInterface.removeConstraint('exam_seatings', 'uq_exam_seating_student_slot')
    await queryInterface.sequelize.query(
      "UPDATE exam_seatings SET source_type = 'range' WHERE source_type = 'single'",
    )
    await queryInterface.changeColumn('exam_seatings', 'source_type', {
      type: DataTypes.ENUM('range', 'csv'),
      allowNull: false,
    })
    await queryInterface.removeColumn('exam_seatings', 'seat_number')
    await queryInterface.removeColumn('exam_seatings', 'subject_id')
    await queryInterface.removeColumn('midterm_exam_sheets', 'attachment_url')
  },
}
