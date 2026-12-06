const { DataTypes } = require('sequelize')

module.exports = (sequelize) =>
  sequelize.define(
    'AlertDispatchLog',
    {
      id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
      eventKey: { type: DataTypes.STRING(255), allowNull: false, unique: true },
      recipientUserId: { type: DataTypes.INTEGER, allowNull: false },
      channel: {
        type: DataTypes.ENUM('in_app', 'email', 'sms_mock', 'voice_call_mock'),
        allowNull: false,
      },
      payload: { type: DataTypes.TEXT, allowNull: false },
      status: { type: DataTypes.ENUM('sent', 'failed', 'queued'), allowNull: false },
    },
    { tableName: 'alert_dispatch_logs', underscored: true },
  )
