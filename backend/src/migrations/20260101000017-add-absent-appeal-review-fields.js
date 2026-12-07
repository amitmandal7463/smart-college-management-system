'use strict'

const { DataTypes, QueryTypes } = require('sequelize')

const reviewedByConstraint = 'fk_absent_appeals_reviewed_by'

module.exports = {
  async up(queryInterface) {
    let columns = await queryInterface.describeTable('absent_appeals')
    if (!columns.review_remarks) {
      await queryInterface.addColumn('absent_appeals', 'review_remarks', {
        type: DataTypes.TEXT,
        allowNull: true,
      })
    }

    columns = await queryInterface.describeTable('absent_appeals')
    if (!columns.reviewed_by) {
      await queryInterface.addColumn('absent_appeals', 'reviewed_by', {
        type: DataTypes.INTEGER,
        allowNull: true,
      })
    }

    const constraints = await queryInterface.sequelize.query(
      `SELECT CONSTRAINT_NAME FROM information_schema.REFERENTIAL_CONSTRAINTS
       WHERE CONSTRAINT_SCHEMA = DATABASE()
         AND TABLE_NAME = 'absent_appeals'
         AND CONSTRAINT_NAME = '${reviewedByConstraint}'`,
      { type: QueryTypes.SELECT },
    )
    if (constraints.length === 0) {
      await queryInterface.addConstraint('absent_appeals', {
        fields: ['reviewed_by'],
        type: 'foreign key',
        name: reviewedByConstraint,
        references: { table: 'users', field: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      })
    }
  },
  async down(queryInterface) {
    const constraints = await queryInterface.sequelize.query(
      `SELECT CONSTRAINT_NAME FROM information_schema.REFERENTIAL_CONSTRAINTS
       WHERE CONSTRAINT_SCHEMA = DATABASE()
         AND TABLE_NAME = 'absent_appeals'
         AND CONSTRAINT_NAME = '${reviewedByConstraint}'`,
      { type: QueryTypes.SELECT },
    )
    if (constraints.length > 0) {
      await queryInterface.removeConstraint('absent_appeals', reviewedByConstraint)
    }

    const columns = await queryInterface.describeTable('absent_appeals')
    if (columns.reviewed_by) {
      await queryInterface.removeColumn('absent_appeals', 'reviewed_by')
    }
    if (columns.review_remarks) {
      await queryInterface.removeColumn('absent_appeals', 'review_remarks')
    }
  },
}
