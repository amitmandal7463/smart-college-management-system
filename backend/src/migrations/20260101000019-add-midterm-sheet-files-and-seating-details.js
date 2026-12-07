'use strict'

const { DataTypes, QueryTypes } = require('sequelize')

const subjectConstraint = 'fk_exam_seatings_subject_id'
const seatingConstraints = [
  {
    fields: ['exam_date', 'shift', 'single_roll_no'],
    name: 'uq_exam_seating_student_slot',
  },
  {
    fields: ['exam_date', 'shift', 'building', 'room_no', 'seat_number'],
    name: 'uq_exam_seating_room_slot',
  },
]

async function hasConstraint(queryInterface, constraintName) {
  const constraints = await queryInterface.sequelize.query(
    `SELECT CONSTRAINT_NAME FROM information_schema.TABLE_CONSTRAINTS
     WHERE CONSTRAINT_SCHEMA = DATABASE()
       AND TABLE_NAME = 'exam_seatings'
       AND CONSTRAINT_NAME = :constraintName`,
    {
      replacements: { constraintName },
      type: QueryTypes.SELECT,
    },
  )
  return constraints.length > 0
}

async function sourceTypeIncludesSingle(queryInterface) {
  const columns = await queryInterface.sequelize.query(
    `SELECT COLUMN_TYPE FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = 'exam_seatings'
       AND COLUMN_NAME = 'source_type'`,
    { type: QueryTypes.SELECT },
  )
  return columns.length > 0 && columns[0].COLUMN_TYPE.includes("'single'")
}

module.exports = {
  async up(queryInterface) {
    let columns = await queryInterface.describeTable('midterm_exam_sheets')
    if (!columns.attachment_url) {
      await queryInterface.addColumn('midterm_exam_sheets', 'attachment_url', {
        type: DataTypes.STRING(500),
        allowNull: true,
      })
    }

    columns = await queryInterface.describeTable('exam_seatings')
    if (!columns.subject_id) {
      await queryInterface.addColumn('exam_seatings', 'subject_id', {
        type: DataTypes.INTEGER,
        allowNull: true,
      })
    }
    if (!await hasConstraint(queryInterface, subjectConstraint)) {
      await queryInterface.addConstraint('exam_seatings', {
        fields: ['subject_id'],
        type: 'foreign key',
        name: subjectConstraint,
        references: { table: 'subjects', field: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      })
    }

    columns = await queryInterface.describeTable('exam_seatings')
    if (!columns.seat_number) {
      await queryInterface.addColumn('exam_seatings', 'seat_number', {
        type: DataTypes.STRING(30),
        allowNull: true,
      })
    }
    if (!await sourceTypeIncludesSingle(queryInterface)) {
      await queryInterface.changeColumn('exam_seatings', 'source_type', {
        type: DataTypes.ENUM('range', 'csv', 'single'),
        allowNull: false,
      })
    }

    for (const constraint of seatingConstraints) {
      if (!await hasConstraint(queryInterface, constraint.name)) {
        await queryInterface.addConstraint('exam_seatings', {
          fields: constraint.fields,
          type: 'unique',
          name: constraint.name,
        })
      }
    }
  },

  async down(queryInterface) {
    for (const constraint of [...seatingConstraints].reverse()) {
      if (await hasConstraint(queryInterface, constraint.name)) {
        await queryInterface.removeConstraint('exam_seatings', constraint.name)
      }
    }
    await queryInterface.sequelize.query(
      "UPDATE exam_seatings SET source_type = 'range' WHERE source_type = 'single'",
    )
    if (await sourceTypeIncludesSingle(queryInterface)) {
      await queryInterface.changeColumn('exam_seatings', 'source_type', {
        type: DataTypes.ENUM('range', 'csv'),
        allowNull: false,
      })
    }

    if (await hasConstraint(queryInterface, subjectConstraint)) {
      await queryInterface.removeConstraint('exam_seatings', subjectConstraint)
    }

    let columns = await queryInterface.describeTable('exam_seatings')
    if (columns.seat_number) {
      await queryInterface.removeColumn('exam_seatings', 'seat_number')
    }
    columns = await queryInterface.describeTable('exam_seatings')
    if (columns.subject_id) {
      await queryInterface.removeColumn('exam_seatings', 'subject_id')
    }
    columns = await queryInterface.describeTable('midterm_exam_sheets')
    if (columns.attachment_url) {
      await queryInterface.removeColumn('midterm_exam_sheets', 'attachment_url')
    }
  },
}
