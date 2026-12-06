'use strict'

const { DataTypes } = require('sequelize')

module.exports = {
  async up(queryInterface) {
    await queryInterface.createTable('exam_seatings', {
      id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
      exam_name: { type: DataTypes.STRING(200), allowNull: false },
      exam_date: { type: DataTypes.DATEONLY, allowNull: false },
      shift: { type: DataTypes.STRING(40), allowNull: false },
      building: { type: DataTypes.STRING(120), allowNull: false },
      room_no: { type: DataTypes.STRING(40), allowNull: false },
      roll_start: { type: DataTypes.STRING(30), allowNull: true },
      roll_end: { type: DataTypes.STRING(30), allowNull: true },
      single_roll_no: { type: DataTypes.STRING(30), allowNull: true },
      source_type: { type: DataTypes.ENUM('range', 'csv'), allowNull: false },
      created_by: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      created_at: { type: DataTypes.DATE, allowNull: false },
      updated_at: { type: DataTypes.DATE, allowNull: false },
    })
  },
  async down(queryInterface) {
    await queryInterface.dropTable('exam_seatings')
  },
}
