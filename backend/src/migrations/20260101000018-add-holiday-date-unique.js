'use strict'

module.exports = {
  async up(queryInterface) {
    await queryInterface.addConstraint('holidays', {
      fields: ['holiday_date'],
      type: 'unique',
      name: 'uq_holidays_holiday_date',
    })
  },
  async down(queryInterface) {
    await queryInterface.removeConstraint('holidays', 'uq_holidays_holiday_date')
  },
}
