'use strict'

const { DataTypes } = require('sequelize')

const collegeName = 'Lakshmi Narain College of Technology Excellence (LNCTE), Bhopal'

module.exports = {
  async up(queryInterface) {
    await queryInterface.addColumn('users', 'college_name', {
      type: DataTypes.STRING(150),
      allowNull: false,
      defaultValue: collegeName,
    })
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('users', 'college_name')
  },
}
