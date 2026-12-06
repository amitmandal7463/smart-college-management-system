'use strict'

const { DataTypes } = require('sequelize')

module.exports = {
  async up(queryInterface) {
    await queryInterface.addColumn('absent_appeals', 'review_remarks', {
      type: DataTypes.TEXT,
      allowNull: true,
    })
    await queryInterface.addColumn('absent_appeals', 'reviewed_by', {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: { model: 'users', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'SET NULL',
    })
  },
  async down(queryInterface) {
    await queryInterface.removeColumn('absent_appeals', 'reviewed_by')
    await queryInterface.removeColumn('absent_appeals', 'review_remarks')
  },
}
