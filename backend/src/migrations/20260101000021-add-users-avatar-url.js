'use strict'

const { DataTypes } = require('sequelize')

module.exports = {
  async up(queryInterface) {
    await queryInterface.addColumn('users', 'avatar_url', {
      type: DataTypes.STRING(255),
      allowNull: true,
    })
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('users', 'avatar_url')
  },
}
