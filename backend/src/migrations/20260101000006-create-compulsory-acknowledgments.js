'use strict'

const { DataTypes } = require('sequelize')

module.exports = {
  async up(queryInterface) {
    await queryInterface.createTable('compulsory_acknowledgments', {
      id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
      work_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: 'compulsory_works', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      student_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      status: {
        type: DataTypes.ENUM('Pending', 'Acknowledged', 'Overdue'),
        allowNull: false,
        defaultValue: 'Pending',
      },
      acknowledged_at: { type: DataTypes.DATE, allowNull: true },
      created_at: { type: DataTypes.DATE, allowNull: false },
      updated_at: { type: DataTypes.DATE, allowNull: false },
    })
    await queryInterface.addConstraint('compulsory_acknowledgments', {
      fields: ['work_id', 'student_id'],
      type: 'unique',
      name: 'uq_compulsory_acknowledgments_work_student',
    })
  },
  async down(queryInterface) {
    await queryInterface.dropTable('compulsory_acknowledgments')
  },
}
