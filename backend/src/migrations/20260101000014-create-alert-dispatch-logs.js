'use strict'

const { DataTypes } = require('sequelize')

module.exports = {
  async up(queryInterface) {
    await queryInterface.createTable('alert_dispatch_logs', {
      id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
      event_key: { type: DataTypes.STRING(255), allowNull: false, unique: true },
      recipient_user_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      channel: {
        type: DataTypes.ENUM('in_app', 'email', 'sms_mock', 'voice_call_mock'),
        allowNull: false,
      },
      payload: { type: DataTypes.TEXT, allowNull: false },
      status: { type: DataTypes.ENUM('sent', 'failed', 'queued'), allowNull: false },
      created_at: { type: DataTypes.DATE, allowNull: false },
      updated_at: { type: DataTypes.DATE, allowNull: false },
    })
  },
  async down(queryInterface) {
    await queryInterface.dropTable('alert_dispatch_logs')
  },
}
